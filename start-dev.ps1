param(
    [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$frontendPath = Join-Path $projectRoot 'frontend'
$powerShellPath = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'

if (-not (Test-Path (Join-Path $projectRoot '.env'))) {
    throw "Missing .env file in $projectRoot. Configure the backend before starting."
}
if (-not (Test-Path (Join-Path $frontendPath 'node_modules'))) {
    throw "Frontend dependencies are missing. Run 'npm install' from $frontendPath first."
}
$npmCommand = Get-Command 'npm.cmd' -ErrorAction SilentlyContinue
if (-not $npmCommand) {
    throw 'npm.cmd was not found. Install Node.js and add it to PATH.'
}
if (-not (Test-Path $powerShellPath)) {
    throw "Windows PowerShell was not found at $powerShellPath."
}

$pythonCandidates = @()
if ($env:TAILORED_PYTHON) {
    $pythonCandidates += $env:TAILORED_PYTHON
}
$pythonCandidates += Join-Path $projectRoot '.venv\Scripts\python.exe'
$pythonCommands = @(Get-Command 'python.exe' -All -ErrorAction SilentlyContinue)
foreach ($pythonCommand in $pythonCommands) {
    if ($pythonCommand.Source) {
        $pythonCandidates += $pythonCommand.Source
    }
}

$pythonLauncher = Get-Command 'py.exe' -All -ErrorAction SilentlyContinue | Select-Object -First 1
if ($pythonLauncher) {
    $previousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $launcherRuntimes = & $pythonLauncher.Source -0p 2>$null
    } finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }
    foreach ($runtime in $launcherRuntimes) {
        if ($runtime -match '^\s*-\S+\s+(?:\*\s+)?(?<path>[A-Za-z]:\\.*\\python\.exe)\s*$') {
            $pythonCandidates += $Matches.path
        }
    }
}

$pythonPath = $null
foreach ($candidate in ($pythonCandidates | Select-Object -Unique)) {
    if (-not (Test-Path $candidate)) {
        continue
    }

    $previousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $candidate -c 'import uvicorn, fastapi, sqlalchemy, asyncpg, pydantic_settings' *> $null
        $importsAvailable = $LASTEXITCODE -eq 0
    } finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }
    if ($importsAvailable) {
        $pythonPath = (Resolve-Path $candidate).Path
        break
    }
}
if (-not $pythonPath) {
    throw "No Python interpreter with the backend dependencies was found. Install requirements.txt in an environment that supports this project, or set TAILORED_PYTHON to its python.exe."
}

function ConvertTo-PowerShellLiteral([string]$Value) {
    return "'" + $Value.Replace("'", "''") + "'"
}

function Test-LocalEndpoint([string]$Uri) {
    try {
        $null = Invoke-WebRequest -Uri $Uri -UseBasicParsing -TimeoutSec 2
        return $true
    } catch {
        return $false
    }
}

$backendRunning = Test-LocalEndpoint 'http://127.0.0.1:8000/healthcheck'
$frontendRunning = Test-LocalEndpoint 'http://localhost:5173/'

if ($CheckOnly) {
    Write-Output "Backend Python: $pythonPath"
    Write-Output "Backend: $(if ($backendRunning) { 'already responding at http://localhost:8000' } else { 'will start with run.py' })"
    Write-Output "Frontend: $(if ($frontendRunning) { 'already responding at http://localhost:5173' } else { 'will start with npm run dev' })"
    return
}

if ($backendRunning) {
    Write-Output 'Backend is already responding at http://localhost:8000; reusing it.'
} else {
    $backendCommand = "Set-Location -LiteralPath $(ConvertTo-PowerShellLiteral $projectRoot); & $(ConvertTo-PowerShellLiteral $pythonPath) 'run.py'"
    Start-Process -FilePath $powerShellPath `
        -ArgumentList ('-NoExit -Command "' + $backendCommand + '"') `
        -WorkingDirectory $projectRoot
    Write-Output 'Started backend in a new PowerShell window.'
}

if ($frontendRunning) {
    Write-Output 'Frontend is already responding at http://localhost:5173; reusing it.'
} else {
    $frontendCommand = "Set-Location -LiteralPath $(ConvertTo-PowerShellLiteral $frontendPath); npm.cmd run dev"
    Start-Process -FilePath $powerShellPath `
        -ArgumentList ('-NoExit -Command "' + $frontendCommand + '"') `
        -WorkingDirectory $frontendPath
    Write-Output 'Started frontend in a new PowerShell window.'
}

Write-Output 'Open http://localhost:5173 after Vite starts. Keep both server windows open.'
