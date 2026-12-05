# Tailored frontend

The React/Vite application connects to the FastAPI backend. Start PostgreSQL and the backend first, then run the frontend from this directory:

```powershell
npm install
npm run dev
```

Vite proxies `/api` and `/projects` requests to `http://localhost:8000`. Set a different backend origin with the `VITE_API_PROXY_TARGET` environment variable when needed.

The backend must have its Alembic migrations applied before using project member availability and task source tracking:

```powershell
Set-Location ..\backend
alembic upgrade head
```

Users can register or sign in through the app. Project, task, and team changes are saved through the API; shortcut panel preferences remain in browser local storage. Team members must already have an account registered with the invited email address.
