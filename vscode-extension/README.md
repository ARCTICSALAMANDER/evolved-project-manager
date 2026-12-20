# Tailored for VS Code

This is the initial local-development scaffold for the Tailored VS Code extension. It reads a repository's configured Git remote, current branch, latest commit, and working-tree state. Linking a repository sends only its normalized repository URL to the selected Tailored project; branch and commit details are shown in the extension output channel for now.

When activated, the extension opens a Welcome page with every command, a **Run** action, and a **--help** action. Each command also accepts `--help` as its VS Code command argument (for example, `vscode.commands.executeCommand('tailored.signIn', '--help')`); help opens a page describing that command and its prompted arguments. Normal command arguments are collected through VS Code input prompts rather than terminal parameters.

## Run locally

1. Open this `vscode-extension` folder in VS Code.
2. Press `F5` to launch an Extension Development Host.
3. The Tailored Welcome page opens automatically. Use **Tailored: Configure API** from the page or Command Palette if the backend is not at `http://localhost:8000`.
4. Run **Tailored: Sign In** or **Tailored: Create Account**. Linking a repository also offers both options when signed out.
5. Use **Tailored: Authentication Status** to confirm the connected account, or **Tailored: Sign Out** to remove the stored session.
6. Open a Git repository and run **Tailored: Link Current Git Repository**. Only projects you own can be updated.
7. Choose a project. Its Git repository URL is saved to the backend and displayed in that project's workspace on the website.

Passwords are sent only to the configured Tailored backend for authentication and are not persisted by the extension. Access and refresh tokens are kept in VS Code SecretStorage. The extension does not upload source files or diffs. The website's extension banner is informational only; its download button remains disabled until a packaged release is published.

This scaffold uses the VS Code host's built-in `fetch` and the `git` executable available on `PATH`. Build/package publishing and automatic commit-event synchronization are not included yet.

## Run tests

The extension tests use Node's built-in test runner and need no additional packages:

```powershell
npm test
npm run check
```
