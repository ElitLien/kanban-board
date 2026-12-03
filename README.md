# my-kanban

**🔗 Live demo:** https://bespoke-arithmetic-82e299.netlify.app

> ⚠️ The API is on Render's free tier — the first request after it's been idle
> can take ~30–50s to wake up (just retry).
>
> **Demo login** — email: `vlad@mail.com` · password: `vlad7070`

Kanban board: Node.js API + React SPA.

```
NodeJSProject/
├── backend/      Express 5 + TypeORM + PostgreSQL + Socket.IO
└── frontend/     React 19 + Vite + TanStack Query
```

## Quick start

You need a running PostgreSQL. The backend ships a `docker-compose.yml` that
starts one for you.

**1. Backend**

```bash
cd backend
docker compose up -d        # start PostgreSQL (or point POSTGRES_URL at your own)
npm install
cp .env.example .env        # defaults already match the docker-compose database
npm run db:setup            # create the schema
npm run db:seed             # optional: demo data (alice / bob, password: password123)
npm run dev                 # http://localhost:3000/api
```

> For production, generate real JWT secrets instead of the dev placeholders:
> `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

**2. Frontend** — in another terminal

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Health check: `curl http://localhost:3000/api/health`

Then register via the API and sign in through the form at :5173:

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"vlad@example.com","password":"super-secret-123","name":"Vlad"}'
```

## Three ports that must line up

| What | Value | Where it's set |
|---|---|---|
| API | `3000` | `backend/.env` → `PORT` |
| client | `5173` | `frontend/vite.config.ts` |
| where the client calls | `http://localhost:3000/api` | `frontend/.env` → `VITE_API_URL` |
| who the API lets in | `http://localhost:5173` | `backend/.env` → `CORS_ORIGIN` |

> ⚠️ If the last two rows disagree, you get a CORS error in the browser console
> that looks like "something broke in the network".

## Documentation

- [backend/README.md](backend/README.md) — API, structure, tests
- [frontend/README.md](frontend/README.md) — how the session/token reactivity works on the client

## Status

| | |
|---|---|
| Backend | Done — auth with rotating refresh tokens, projects, tasks, drag-and-drop moves, comments, project members with roles (owner/editor/viewer), a real-time board over WebSocket, and a full test suite. |
| Frontend | Done — full Kanban UI: project list, board with drag-and-drop, task details, comments, member management, and live updates over WebSocket. |
