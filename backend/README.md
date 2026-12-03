# Kanban Task Manager — API

Backend for a Kanban board: authentication with rotating refresh tokens,
projects with role-based access, tasks with drag-and-drop ordering,
comments, and a real-time board over WebSocket.

**Stack:** Node.js · TypeScript · Express 5 · PostgreSQL (TypeORM) · Zod · JWT · Socket.IO · Vitest

---

## Quick start

```bash
# 1. Start PostgreSQL with Docker
docker compose up -d

# 2. Install dependencies and create your .env
npm install
cp .env.example .env

# 3. Create the schema and seed demo data
npm run db:setup
npm run db:seed

# 4. Run the server → http://localhost:3000
npm run dev
```

Check that it is alive:

```bash
curl http://localhost:3000/api/health
```

Demo accounts after `db:seed` (password for both — `password123`):

| Email               | Has                 |
| ------------------- | ------------------- |
| `alice@example.com` | 2 projects, 7 tasks |
| `bob@example.com`   | 1 project, 1 task   |

---

## Scripts

| Command                 | What it does                               |
| ----------------------- | ------------------------------------------ |
| `npm run dev`           | Server with hot reload on file changes     |
| `npm run build`         | Compile to `dist/`                         |
| `npm start`             | Run the compiled build                     |
| `npm run typecheck`     | Type-check without emitting                |
| `npm test`              | Run all tests once                         |
| `npm run test:watch`    | Tests in watch mode                        |
| `npm run test:ui`       | Vitest UI                                  |
| `npm run db:setup`      | Apply the schema from `db/schema.sql`      |
| `npm run db:seed`       | Seed demo data                             |
| `npm run db:reset`      | Drop the schema, re-apply it and re-seed   |
| `npm run migration:run` | Run pending TypeORM migrations             |

---

## Project structure

```
src/
├── server.ts              entry point: listens on the port, graceful shutdown
├── app.ts                 Express assembly (no listen — for tests)
│
├── config/env.ts          validates environment variables at startup
├── db/                    TypeORM data source and entities
├── errors/AppError.ts     error classes → HTTP status codes
├── lib/                   logger
│
├── middleware/
│   ├── auth.middleware.ts       JWT verification
│   ├── validate.middleware.ts   Zod validation
│   ├── error.middleware.ts      central error handler
│   └── notFound.middleware.ts   404 as JSON
│
├── utils/
│   ├── password.ts        scrypt + timing-attack protection
│   └── tokens.ts          JWT access + refresh
│
├── modules/               business logic grouped by domain
│   ├── auth/
│   ├── projects/
│   ├── tasks/
│   └── comments/
│       ├── *.routes.ts        which URLs exist
│       ├── *.controller.ts    HTTP ↔ business logic
│       ├── *.service.ts       the logic itself
│       └── *.schemas.ts       validation rules + types
│
├── realtime/              Socket.IO setup and board broadcasts
└── routes/index.ts        the full API map
```

---

## API

```
POST   /api/auth/register                     register
POST   /api/auth/login                        log in
POST   /api/auth/refresh                       rotate tokens
GET    /api/auth/me                            🔒 profile

GET    /api/projects                           🔒 list (pagination, search, sort)
POST   /api/projects                           🔒 create
GET    /api/projects/:id                        🔒 one
PATCH  /api/projects/:id                        🔒 update
DELETE /api/projects/:id                        🔒 delete

GET    /api/projects/:id/members                🔒 members
POST   /api/projects/:id/members                🔒 add member (by email)
PATCH  /api/projects/:id/members/:userId        🔒 change role
DELETE /api/projects/:id/members/:userId        🔒 remove member

GET    /api/projects/:id/tasks                   🔒 project tasks (filters)
POST   /api/projects/:id/tasks                   🔒 create task

GET    /api/tasks/:id                            🔒
PATCH  /api/tasks/:id                            🔒
PATCH  /api/tasks/:id/move                        🔒 drag-and-drop
DELETE /api/tasks/:id                            🔒

GET    /api/tasks/:id/comments                    🔒 list comments
POST   /api/tasks/:id/comments                    🔒 add comment
PATCH  /api/tasks/:id/comments/:commentId         🔒 edit own comment
DELETE /api/tasks/:id/comments/:commentId         🔒 delete comment
```

🔒 — requires `Authorization: Bearer <accessToken>`

### Roles

Every project member has a role: **owner**, **editor** or **viewer**.

- **owner** — full control, plus managing the team and deleting the project.
- **editor** — create/update/move/delete tasks, write comments, edit project fields.
- **viewer** — read-only.

### Try it manually

```bash
# 1. Log in — grab the accessToken from the response
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"password123"}'

# 2. List projects (paste your token)
curl http://localhost:3000/api/projects \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Tests

```bash
npm test              # run once
npm run test:watch    # re-run on change
```

Tests run against a separate database (a `_test` suffix is derived from
`POSTGRES_URL`), so your dev data is safe.

```
tests/
├── setup.ts              spin up the test DB, clean up between tests
├── helpers/api.ts        helpers so tests read as behavior descriptions
├── unit/                 standalone functions without DB or HTTP
└── integration/          the full chain: HTTP → DB
```

The `🔒 Data isolation between users` block in
`tests/integration/projects.test.ts` is worth special attention — it is
the core security guarantee of the project.
