# Kanban Task Manager — Web Client

Frontend for the Kanban board: React 19 + TypeScript + Vite + TanStack Query.

## Getting started

```bash
npm install
cp .env.example .env   # point it at the backend
npm run dev            # http://localhost:5173
```

`.env` must point at the backend API:

```
VITE_API_URL="http://localhost:3000/api"
```

> ⚠️ Vite exposes **only** variables prefixed with `VITE_` to the browser.
> That is deliberate: otherwise any secret in `.env` would end up in the
> bundle that every visitor can open.

## Scripts

| Command           | What it does                   |
| ----------------- | ------------------------------ |
| `npm run dev`     | Dev server on 5173             |
| `npm run build`   | `tsc -b && vite build`         |
| `npm run lint`    | ESLint                         |
| `npm run preview` | Preview the production build   |

## Structure

```
src/
├── api/
│   ├── client.ts       apiFetch + automatic token refresh (single-flight)
│   ├── tokenStore.ts   reactive session store (useSyncExternalStore)
│   ├── session.ts      session restore on startup
│   ├── errors.ts       ApiError / SessionExpiredError
│   └── types.ts        shapes of the backend responses
├── components/         Modal, Toast, Avatar, cards, members, modals…
├── hooks/
│   └── useProjectRole.ts  current user's role in a project (feature gating)
├── pages/
│   ├── Login/          sign in / register
│   ├── ProjectBoard/   list of projects
│   ├── ProjectDetails/ Kanban board with drag-and-drop
│   └── TaskDetails/    task details + comments
├── App.tsx             routing by session status
└── main.tsx            QueryClient + providers
```

## How the session works

The single most important thing to understand about this app.

```
tokenStore.set()  →  listeners  →  useSyncExternalStore  →  render
      ↑
login / refreshAccessToken / clearSession
```

The left-hand side lives **outside** React (`apiFetch` runs from a fetch
callback, when no component may be mounted). The right-hand side is
inside. `useSyncExternalStore` is the only bridge between them.

The consequence: `Login` has no redirects and the board has no mention
of tokens. A component drops the token into the store and its job is done.

### Three states, not two

```ts
type AuthStatus = "unknown" | "authenticated" | "anonymous";
```

The `accessToken` lives **in memory**, so after a refresh (F5) it is
always `null` — both for an anonymous visitor and for someone who logged
in an hour ago. You can't tell them apart on the first render: to learn
the truth you have to call `/auth/refresh`, which is asynchronous.

`"unknown"` means "the answer is still on its way". Without it the UI has
to guess — and it guesses "anonymous", which makes a logged-in user see a
flash of the login page before their board.

### Where tokens are stored

| Token   | Where                              | Why                                   |
| ------- | ---------------------------------- | ------------------------------------- |
| access  | a module variable in `tokenStore`  | 15 min, should die with the tab       |
| refresh | `localStorage`                     | must survive a page refresh           |

> ⚠️ `localStorage` is a conscious trade-off, not "the right way". Any
> script on the page can read it, so an XSS means a stolen 30-day session.
> The hardened option is an `httpOnly` cookie.

### Single-flight refresh

The backend **rotates** refresh tokens: a successful `/refresh`
immediately revokes the old one. Loading the board fires several parallel
requests, and with an expired token they produce several 401s within the
same millisecond.

A naive implementation would send several `/refresh` calls with one token:
the first succeeds, the rest get 401 — and the user is kicked out. That is
why `client.ts` keeps a single shared refresh promise for everyone
(`refreshPromise ??= …`), and `session.ts` does the same for startup.

A nice side effect: this also cures the double effect invocation under
`<StrictMode>`.
