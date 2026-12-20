const vscode = require('vscode')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const path = require('node:path')

const execFileAsync = promisify(execFile)
const API_URL_KEY = 'tailored.apiUrl'
const ACCESS_TOKEN_KEY = 'tailored.accessToken'
const REFRESH_TOKEN_KEY = 'tailored.refreshToken'
const DEFAULT_API_URL = 'http://localhost:8000'
const AUTH_MODES = {
  signIn: { label: 'Sign in', endpoint: 'login' },
  createAccount: { label: 'Create account', endpoint: 'register' },
}

const COMMANDS = [
  {
    id: 'tailored.showWelcome',
    title: 'Open Welcome',
    summary: 'Open the Tailored welcome page and command directory.',
    arguments: 'No arguments.',
  },
  {
    id: 'tailored.configureApi',
    title: 'Configure API',
    summary: 'Choose the Tailored backend URL used by the extension.',
    arguments: 'Prompts for an HTTP localhost URL or an HTTPS server URL.',
  },
  {
    id: 'tailored.signIn',
    title: 'Sign In',
    summary: 'Authenticate an existing Tailored account and securely store its session.',
    arguments: 'Prompts for username and password. Password is not saved.',
  },
  {
    id: 'tailored.createAccount',
    title: 'Create Account',
    summary: 'Register a Tailored account and securely store its session.',
    arguments: 'Prompts for username, optional email, password confirmation, and optional comma-separated technology stack.',
  },
  {
    id: 'tailored.signOut',
    title: 'Sign Out',
    summary: 'Remove the Tailored access and refresh tokens from VS Code SecretStorage.',
    arguments: 'No arguments.',
  },
  {
    id: 'tailored.authenticationStatus',
    title: 'Authentication Status',
    summary: 'Check the current Tailored session and show the signed-in username.',
    arguments: 'No arguments. Requires an active Tailored session.',
  },
  {
    id: 'tailored.linkRepository',
    title: 'Link Current Git Repository',
    summary: 'Connect a local Git repository to one of your Tailored projects.',
    arguments: 'No positional arguments. Prompts for sign-in if needed, a Git repository, and an owned Tailored project.',
  },
]

let welcomePanel

function validateApiUrl(value) {
  const url = new URL(value)
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback)) {
    throw new Error('Use HTTPS for remote Tailored servers. HTTP is allowed only for localhost.')
  }
  if (url.username || url.password) throw new Error('Do not include credentials in the Tailored API URL.')
  return url.toString().replace(/\/+$/, '')
}

async function git(root, ...args) {
  try {
    const { stdout } = await execFileAsync('git', ['-C', root, ...args], {
      windowsHide: true,
      maxBuffer: 1024 * 1024,
    })
    return stdout.trim()
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`Git command failed: ${detail}`)
  }
}

function getApiUrl(context) {
  return validateApiUrl(context.globalState.get(API_URL_KEY, DEFAULT_API_URL))
}

function publicRepositoryUrl(remoteUrl) {
  let url
  try {
    url = new URL(remoteUrl)
  } catch {
    const scpRemote = /^(?:[^@]+@)?([^:]+):(.+)$/.exec(remoteUrl)
    if (!scpRemote) throw new Error('The Git remote must be an HTTP, HTTPS, or SSH repository URL.')
    return `https://${scpRemote[1]}/${scpRemote[2].replace(/\.git$/, '')}`
  }

  if (!['http:', 'https:', 'ssh:'].includes(url.protocol)) {
    throw new Error('The Git remote must use HTTP, HTTPS, or SSH.')
  }
  const protocol = url.protocol === 'ssh:' ? 'https:' : url.protocol
  const pathname = url.pathname.replace(/\.git$/, '').replace(/\/+$/, '')
  return `${protocol}//${url.host}${pathname}`
}

async function request(context, route, options = {}) {
  const apiUrl = getApiUrl(context)
  const send = async (token) => fetch(`${apiUrl}${route}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  let response = await send(await context.secrets.get(ACCESS_TOKEN_KEY))
  if (response.status === 401) {
    const refreshToken = await context.secrets.get(REFRESH_TOKEN_KEY)
    if (!refreshToken) throw new Error('Your Tailored session expired. Run “Tailored: Sign In” again.')

    const refreshResponse = await fetch(
      `${apiUrl}/api/auth/refresh?refresh_token=${encodeURIComponent(refreshToken)}`,
      { method: 'POST' },
    )
    if (!refreshResponse.ok) {
      await context.secrets.delete(ACCESS_TOKEN_KEY)
      await context.secrets.delete(REFRESH_TOKEN_KEY)
      throw new Error('Your Tailored session expired. Run “Tailored: Sign In” again.')
    }

    const tokens = await refreshResponse.json()
    await context.secrets.store(ACCESS_TOKEN_KEY, tokens.token)
    response = await send(tokens.token)
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status}).`
    try {
      const body = await response.json()
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      detail = response.statusText || detail
    }
    throw new Error(detail)
  }

  if (response.status === 204) return undefined
  return response.json()
}

async function responseMessage(response, fallback) {
  try {
    const body = await response.json()
    if (typeof body.detail === 'string') return body.detail
  } catch {
    return response.statusText || fallback
  }
  return fallback
}

async function configureApi(context) {
  const value = await vscode.window.showInputBox({
    prompt: 'Tailored backend URL',
    value: getApiUrl(context),
    placeHolder: 'http://localhost:8000',
    validateInput: (input) => {
      try {
        validateApiUrl(input)
        return undefined
      } catch (error) {
        return error instanceof Error ? error.message : 'Enter a valid backend URL.'
      }
    },
  })
  if (!value) return
  await context.globalState.update(API_URL_KEY, validateApiUrl(value))
  void vscode.window.showInformationMessage('Tailored API URL saved.')
}

async function authenticate(context, mode) {
  const username = await vscode.window.showInputBox({
    prompt: 'Tailored username',
    ignoreFocusOut: true,
    validateInput: (value) => value.trim() ? undefined : 'Enter your username.',
  })
  if (!username) return

  const payload = { username: username.trim() }
  if (mode === AUTH_MODES.createAccount) {
    const email = await vscode.window.showInputBox({
      prompt: 'Email address (optional)',
      ignoreFocusOut: true,
      validateInput: (value) => !value || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)
        ? undefined
        : 'Enter a valid email address.',
    })
    if (email === undefined) return
    if (email.trim()) payload.email = email.trim()
  }

  const password = await vscode.window.showInputBox({
    prompt: mode === AUTH_MODES.createAccount ? 'Choose a password' : 'Tailored password',
    password: true,
    ignoreFocusOut: true,
    validateInput: (value) => value ? undefined : 'Enter your password.',
  })
  if (!password) return

  if (mode === AUTH_MODES.createAccount) {
    const confirmation = await vscode.window.showInputBox({
      prompt: 'Confirm your password',
      password: true,
      ignoreFocusOut: true,
    })
    if (confirmation === undefined) return
    if (confirmation !== password) throw new Error('The passwords do not match.')

    const techStack = await vscode.window.showInputBox({
      prompt: 'Technology stack (optional, comma separated)',
      ignoreFocusOut: true,
      placeHolder: 'TypeScript, Python',
    })
    if (techStack === undefined) return
    payload.tech_stack = techStack.split(',').map((skill) => skill.trim()).filter(Boolean)
  }

  payload.password = password
  const response = await fetch(`${getApiUrl(context)}/api/auth/${mode.endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw new Error(await responseMessage(response, `${mode.label} failed (${response.status}).`))
  }

  const tokens = await response.json()
  if (typeof tokens.token !== 'string' || typeof tokens.refresh_token !== 'string') {
    throw new Error('Tailored returned an invalid authentication response.')
  }
  await context.secrets.store(ACCESS_TOKEN_KEY, tokens.token)
  await context.secrets.store(REFRESH_TOKEN_KEY, tokens.refresh_token)
  void vscode.window.showInformationMessage(`${mode.label} successful. You are connected to Tailored.`)
}

async function signIn(context) {
  await authenticate(context, AUTH_MODES.signIn)
}

async function createAccount(context) {
  await authenticate(context, AUTH_MODES.createAccount)
}

async function signOut(context) {
  await context.secrets.delete(ACCESS_TOKEN_KEY)
  await context.secrets.delete(REFRESH_TOKEN_KEY)
  void vscode.window.showInformationMessage('Signed out of Tailored.')
}

async function showAuthenticationStatus(context) {
  if (!await context.secrets.get(ACCESS_TOKEN_KEY)) {
    void vscode.window.showInformationMessage('You are not signed in to Tailored.')
    return
  }

  const profile = await request(context, '/api/users/profile')
  void vscode.window.showInformationMessage(`Signed in to Tailored as ${profile.username}.`)
}

async function ensureSignedIn(context) {
  if (await context.secrets.get(ACCESS_TOKEN_KEY)) return true

  const choice = await vscode.window.showQuickPick([
    AUTH_MODES.signIn.label,
    AUTH_MODES.createAccount.label,
  ], { placeHolder: 'Sign in or create a Tailored account to link this repository' })
  if (!choice) return false

  if (choice === AUTH_MODES.createAccount.label) await createAccount(context)
  else await signIn(context)
  return Boolean(await context.secrets.get(ACCESS_TOKEN_KEY))
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

function getWelcomeHtml() {
  const nonce = require('node:crypto').randomBytes(16).toString('base64')
  const cards = COMMANDS.map((command) => `
    <article class="command-card">
      <div class="card-copy">
        <h2>${escapeHtml(command.title)}</h2>
        <p>${escapeHtml(command.summary)}</p>
        <code>${escapeHtml(command.id)}</code>
      </div>
      <div class="card-actions">
        <button class="run" data-command="${escapeHtml(command.id)}">Run</button>
        <button class="help" data-help="${escapeHtml(command.id)}">--help</button>
      </div>
    </article>
  `).join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <title>Tailored</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 34px 22px 48px; color: var(--vscode-foreground); background: var(--vscode-editor-background); font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); }
    main { width: min(100%, 820px); margin: 0 auto; }
    .hero { display: flex; align-items: flex-start; gap: 16px; margin-bottom: 28px; }
    .mark { display: grid; width: 42px; height: 42px; flex: 0 0 auto; place-items: center; border-radius: 12px; color: #fff; background: #7658d5; font-size: 19px; font-weight: 700; }
    .eyebrow { margin: 2px 0 6px; color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase; }
    h1 { margin: 0; font-size: 26px; font-weight: 650; letter-spacing: -.5px; }
    .intro { max-width: 600px; margin: 9px 0 0; color: var(--vscode-descriptionForeground); line-height: 1.6; }
    .section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 25px 0 10px; }
    .section-heading h2 { margin: 0; font-size: 15px; }
    .section-heading span { color: var(--vscode-descriptionForeground); font-size: 11px; }
    .command-list { display: grid; gap: 9px; }
    .command-card { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px; border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); border-radius: 9px; background: var(--vscode-editorWidget-background, var(--vscode-sideBar-background)); }
    .card-copy { min-width: 0; }
    .card-copy h2 { margin: 0; font-size: 13px; font-weight: 600; }
    .card-copy p { margin: 5px 0 8px; color: var(--vscode-descriptionForeground); line-height: 1.45; }
    code { color: var(--vscode-textPreformat-foreground); font-family: var(--vscode-editor-font-family); font-size: 11px; }
    .card-actions { display: flex; flex: 0 0 auto; gap: 7px; }
    button { min-height: 29px; padding: 0 10px; border: 1px solid var(--vscode-button-border, transparent); border-radius: 5px; color: var(--vscode-button-foreground); background: var(--vscode-button-background); font: inherit; cursor: pointer; }
    button:hover { background: var(--vscode-button-hoverBackground); }
    button.help { color: var(--vscode-foreground); background: transparent; border-color: var(--vscode-input-border, var(--vscode-panel-border)); font-family: var(--vscode-editor-font-family); }
    button.help:hover { background: var(--vscode-toolbar-hoverBackground); }
    .hint { margin-top: 20px; color: var(--vscode-descriptionForeground); font-size: 11px; line-height: 1.6; }
    .hint code { color: var(--vscode-textLink-foreground); }
    @media (max-width: 520px) { body { padding: 22px 14px; } .command-card { align-items: flex-start; flex-direction: column; } .card-actions { align-self: flex-end; } }
  </style>
</head>
<body>
  <main>
    <header class="hero">
      <div class="mark" aria-hidden="true">T</div>
      <div>
        <div class="eyebrow">Tailored for VS Code</div>
        <h1>Welcome to Tailored</h1>
        <p class="intro">Connect the code you’re working on with your Tailored projects. Use the command directory below to get started, or ask any command for <code>--help</code>.</p>
      </div>
    </header>
    <div class="section-heading"><h2>Commands</h2><span>Choose a command to run or view its help</span></div>
    <section class="command-list">${cards}</section>
    <p class="hint">You can also find these in the Command Palette with the <code>Tailored:</code> prefix. Every command accepts <code>--help</code> to show its purpose and required inputs.</p>
  </main>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    document.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.command) vscode.postMessage({ type: 'run', command: button.dataset.command });
      if (button.dataset.help) vscode.postMessage({ type: 'help', command: button.dataset.help });
    });
  </script>
</body>
</html>`
}

function showCommandHelp(commandId) {
  const command = COMMANDS.find((item) => item.id === commandId)
  if (!command) throw new Error(`Help is not available for command "${commandId}".`)

  const panel = vscode.window.createWebviewPanel(
    'tailored.commandHelp',
    `Tailored Help: ${command.title}`,
    vscode.ViewColumn.Beside,
    { enableScripts: false },
  )
  panel.webview.html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  body { max-width: 680px; margin: 0 auto; padding: 28px 22px; color: var(--vscode-foreground); background: var(--vscode-editor-background); font-family: var(--vscode-font-family); }
  .eyebrow { color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; }
  h1 { margin: 8px 0 18px; font-size: 24px; }
  p, li { color: var(--vscode-descriptionForeground); line-height: 1.65; }
  h2 { margin: 22px 0 6px; font-size: 14px; }
  code { color: var(--vscode-textPreformat-foreground); font-family: var(--vscode-editor-font-family); font-size: 12px; }
  .usage { padding: 12px; border: 1px solid var(--vscode-panel-border); border-radius: 6px; background: var(--vscode-editorWidget-background); }
</style></head>
<body>
  <div class="eyebrow">Tailored command help</div>
  <h1>${escapeHtml(command.title)}</h1>
  <p>${escapeHtml(command.summary)}</p>
  <h2>Arguments</h2>
  <p>${escapeHtml(command.arguments)}</p>
  <h2>Help option</h2>
  <p class="usage"><code>${escapeHtml(command.id)} --help</code></p>
  <p>Commands are also available from the Command Palette. Select <strong>Tailored: ${escapeHtml(command.title)}</strong> to run this action.</p>
</body></html>`
}

function showWelcome(context) {
  if (welcomePanel) {
    welcomePanel.reveal(vscode.ViewColumn.One)
    return
  }

  welcomePanel = vscode.window.createWebviewPanel(
    'tailored.welcome',
    'Tailored Welcome',
    vscode.ViewColumn.One,
    { enableScripts: true, retainContextWhenHidden: true },
  )
  welcomePanel.webview.html = getWelcomeHtml()
  welcomePanel.webview.onDidReceiveMessage((message) => {
    if (!message || !['help', 'run'].includes(message.type)) return
    if (!COMMANDS.some((command) => command.id === message.command)) return
    const argument = message.type === 'help' ? '--help' : undefined
    void vscode.commands.executeCommand(message.command, ...(argument ? [argument] : []))
  }, undefined, context.subscriptions)
  welcomePanel.onDidDispose(() => { welcomePanel = undefined }, undefined, context.subscriptions)
}

async function discoverRepositories() {
  const workspaceFolders = vscode.workspace.workspaceFolders ?? []
  if (!workspaceFolders.length) throw new Error('Open a Git repository folder in VS Code first.')

  const roots = new Set()
  for (const folder of workspaceFolders) {
    try {
      roots.add(await git(folder.uri.fsPath, 'rev-parse', '--show-toplevel'))
    } catch {
      // Other workspace folders may not be Git repositories.
    }
  }
  if (!roots.size) throw new Error('No Git repository was found in the current workspace.')

  const choices = [...roots].map((root) => ({
    label: path.basename(root),
    description: root,
    root,
  }))
  if (choices.length === 1) return choices[0]
  return vscode.window.showQuickPick(choices, { placeHolder: 'Choose a Git repository to link' })
}

async function readGitContext(root) {
  const remoteNames = (await git(root, 'remote')).split(/\r?\n/).filter(Boolean)
  if (!remoteNames.length) throw new Error('This Git repository has no remotes configured.')

  let remoteName = remoteNames.includes('origin') ? 'origin' : remoteNames[0]
  if (remoteNames.length > 1 && !remoteNames.includes('origin')) {
    const selected = await vscode.window.showQuickPick(remoteNames, {
      placeHolder: 'Choose which Git remote to link to Tailored',
    })
    if (!selected) return undefined
    remoteName = selected
  }

  const remoteUrl = await git(root, 'remote', 'get-url', remoteName)
  const branch = await git(root, 'branch', '--show-current') || 'Detached HEAD'
  const commit = await git(root, 'log', '-1', '--format=%H%n%s')
  const [commitHash, commitMessage] = commit.split(/\r?\n/, 2)
  const hasChanges = Boolean(await git(root, 'status', '--porcelain'))
  return {
    remoteUrl: publicRepositoryUrl(remoteUrl),
    branch,
    commitHash,
    commitMessage,
    hasChanges,
  }
}

async function linkRepository(context, output) {
  if (!await ensureSignedIn(context)) return

  const repository = await discoverRepositories()
  if (!repository) return
  const gitContext = await readGitContext(repository.root)
  if (!gitContext) return

  const [projects, profile] = await Promise.all([
    request(context, '/api/projects/list'),
    request(context, '/api/users/profile'),
  ])
  const ownedProjects = Array.isArray(projects)
    ? projects.filter((project) => project.owner_id === profile.user_id)
    : []
  if (!ownedProjects.length) {
    throw new Error('No projects owned by your account were found.')
  }

  const selectedProject = await vscode.window.showQuickPick(
    ownedProjects.map((project) => ({
      label: project.name,
      description: project.repository_url || 'No repository linked',
      projectId: project.project_id,
    })),
    { placeHolder: 'Choose the Tailored project to update' },
  )
  if (!selectedProject) return

  await request(context, '/api/projects/update', {
    method: 'PATCH',
    body: JSON.stringify({
      project_id: selectedProject.projectId,
      repository_url: gitContext.remoteUrl,
    }),
  })

  output.appendLine([
    `Linked project: ${selectedProject.label}`,
    `Repository: ${gitContext.remoteUrl}`,
    `Branch: ${gitContext.branch}`,
    `Latest commit: ${gitContext.commitHash} ${gitContext.commitMessage}`,
    `Working tree: ${gitContext.hasChanges ? 'has uncommitted changes' : 'clean'}`,
  ].join('\n'))
  output.show(true)
  void vscode.window.showInformationMessage(
    `Linked ${selectedProject.label} to this Git repository. The website now shows the repository link.`,
  )
}

function activate(context) {
  const output = vscode.window.createOutputChannel('Tailored')
  const run = (commandId, action) => async (...args) => {
    if (args.length === 1 && args[0] === '--help') {
      showCommandHelp(commandId)
      return
    }
    if (args.length) {
      void vscode.window.showErrorMessage(
        `Tailored: Unknown argument "${String(args[0])}". Run ${commandId} --help for usage.`,
      )
      return
    }
    try {
      await action()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      output.appendLine(message)
      void vscode.window.showErrorMessage(`Tailored: ${message}`)
    }
  }
  const register = (commandId, action) => {
    return vscode.commands.registerCommand(commandId, run(commandId, action))
  }

  context.subscriptions.push(
    output,
    register('tailored.showWelcome', () => showWelcome(context)),
    register('tailored.configureApi', () => configureApi(context)),
    register('tailored.signIn', () => signIn(context)),
    register('tailored.createAccount', () => createAccount(context)),
    register('tailored.signOut', () => signOut(context)),
    register('tailored.authenticationStatus', () => showAuthenticationStatus(context)),
    register('tailored.linkRepository', () => linkRepository(context, output)),
  )
  showWelcome(context)
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
  validateApiUrl,
  publicRepositoryUrl,
  readGitContext,
  COMMANDS,
}
