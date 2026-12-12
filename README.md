# OpsLog — Lightweight Incident & Service Status Tracker

OpsLog is a small MERN application for engineering teams that need a trustworthy record of production
incidents without adopting a heavyweight incident-management platform. Teams register the services they
own, open incidents at a severity from P1 to P4, post timestamped timeline updates as they investigate,
and resolve incidents when service is restored.

The problem it solves: during an outage the useful information is scattered across chat threads, pager
alerts, and deploy logs. OpsLog keeps the **current status**, the **severity**, the **affected service**,
and the **ordered response timeline** in one place. After the incident, the same record is the source for
MTTR and active-severity metrics.

**Live demo:** not deployed (runs locally in under two minutes — see [Setup](#5-setup--installation))

---

## 1. Project name & description

| | |
|---|---|
| **Name** | OpsLog |
| **Category** | Incident response / service status tracking |
| **Users** | On-call engineers, SREs, platform teams |
| **Core loop** | Register service → log incident → post updates → resolve → review metrics |
| **Build scope** | 48-hour take-home: full-stack CRUD, auth, filtering, analytics, and automated API tests |

The workflow is intentionally narrow. An incident is opened in `investigating`, moves forward through
`identified` → `monitoring` → `resolved`, and is locked once resolved. That constraint keeps the timeline
honest: the record cannot be quietly rewritten after the fact.

---

## 2. Features & functionality

### Incident workflow
- Register services with an owner team and a tier (`tier-1` … `tier-3`).
- Open an incident against a service with a P1–P4 severity.
- Post timeline updates with an explicit status; every entry stores who wrote it and when.
- Forward-only status transitions (`investigating` → `identified` → `monitoring` → `resolved`).
  Backwards moves and updates to resolved incidents are rejected with `409 Conflict`.
- Dedicated resolve action that stamps `resolvedAt` and appends a closing timeline entry.
- Delete permission is limited to the reporter or an admin.

### Dashboard & analytics
- Four KPI cards: open incidents, active P1s, mean time to resolve (MTTR), resolved in the last 7 days.
- Live aggregation: active counts by severity and by status.
- Filter by status and severity, sort by newest/oldest/severity, and search title/service name.
- Server-side pagination (page size capped at 50).
- Loading skeletons, empty states, and inline API error messages.

### Security
- JWT stored in an `httpOnly`, `sameSite=strict` cookie (no token in `localStorage`).
- `bcryptjs` password hashing with 12 salt rounds; `passwordHash` is `select: false` and never serialized.
- Zod validation with `.strict()` schemas, which blocks mass-assignment attempts such as `role: "admin"`.
- `express-mongo-sanitize` strips MongoDB operators from body, query, and params.
- Escaped regex search input to avoid ReDoS on unindexed terms.
- `helmet` headers, CORS locked to `CLIENT_URL`, 16 KB JSON body cap, and rate limiting
  (200 requests / 15 min globally, 15 / 15 min on auth).
- Centralized error middleware that maps Mongoose errors and never leaks stack traces.

### UX details
- High-contrast operational palette, semantic status/severity pills, 16–18 px Lucide icons.
- Confirmation dialogs before deleting incidents or services.
- Keyboard-dismissable modals, table row navigation, responsive layout.
- Demo account button on the sign-in screen.

---

## 3. Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 18, Vite 6, React Router 6, Tailwind CSS 3, Lucide icons, Axios |
| Backend | Node.js (ESM), Express 4, Mongoose 8 |
| Database | MongoDB (local or Atlas) |
| Auth | JSON Web Tokens in an httpOnly cookie |
| Validation | Zod |
| Security | helmet, cors, express-rate-limit, express-mongo-sanitize, bcryptjs |
| Tests | Jest 29, Supertest 7, mongodb-memory-server |
| Tooling | nodemon, concurrently, cross-env |

---

## 4. Architecture & API

### Request flow

```mermaid
flowchart LR
  B["React SPA<br/>Vite + Tailwind"] -->|"axios · withCredentials"| E["Express /api"]
  subgraph Server
    E -->     M["helmet · cors · rate limit<br/>16 KB JSON cap · mongo-sanitize"]
    M --> A["JWT cookie auth"]
    A --> Z["Zod validation<br/>(body + query)"]
    Z --> C["Controllers<br/>(thin, async)"]
    C --> O["Mongoose models"]
    O --> D[(MongoDB)]
  end
```

The Express app lives in `server/src/app.js` and is exported **without** calling `listen`, so Supertest can
mount it directly. `server/src/server.js` is the only place that connects the database and starts the
HTTP listener.

### Data model

```
User      { name, email(unique), passwordHash, role: admin|responder }
Service   { name(unique), description, ownerTeam, tier: tier-1|tier-2|tier-3 }
Incident  { title, description, service→Service, serviceName, severity P1–P4,
            status investigating|identified|monitoring|resolved,
            createdBy→User, timeline[], resolvedAt }
Timeline  { message, status, updatedBy→User, createdAt }   // embedded subdocument
```

`Incident` keeps a denormalized `serviceName` so list responses do not need a join for display, while the
`service` reference remains the source of truth for filtering. Dashboard reads use a compound index on
`{ status, severity, createdAt: -1 }`.

### API endpoints

All routes are prefixed with `/api`. Every route except auth and health requires the session cookie.

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Liveness probe |
| POST | `/auth/register` | Public | Create account, set cookie |
| POST | `/auth/login` | Public | Authenticate, set cookie |
| POST | `/auth/logout` | Public | Clear cookie |
| GET | `/auth/me` | User | Current session user |
| GET | `/services` | User | List services + active incident counts |
| POST | `/services` | User | Register a service |
| PATCH | `/services/:id` | User | Update service (renames history label) |
| DELETE | `/services/:id` | Admin | Delete unused service |
| GET | `/incidents` | User | List/filter/search/paginate incidents |
| POST | `/incidents` | User | Open an incident |
| GET | `/incidents/stats` | User | KPI + breakdown aggregations |
| GET | `/incidents/:id` | User | Full incident with timeline |
| PATCH | `/incidents/:id` | User | Edit title/description/severity/service |
| POST | `/incidents/:id/timeline` | User | Append update, advance status |
| POST | `/incidents/:id/resolve` | User | Resolve and stamp `resolvedAt` |
| DELETE | `/incidents/:id` | Reporter/Admin | Delete incident |

**List query parameters:** `status`, `severity`, `service`, `search`, `page` (default 1),
`limit` (default 10, max 50), `sort` (`newest` | `oldest` | `severity`).

### Repository layout

```
opslog/
├── client/
│   ├── src/
│   │   ├── api/client.js          # axios instance + interceptors + error helper
│   │   ├── components/            # Layout, Badge, Button, Field, Modal, KPI, skeletons
│   │   ├── context/AuthContext.jsx
│   │   ├── hooks/                 # useIncidents, useServices, useDebounce
│   │   ├── pages/                 # Login, Dashboard, IncidentDetail, Services
│   │   └── utils/                 # formatters, status maps
│   └── .env.example
├── server/
│   ├── src/
│   │   ├── config/                # env.js, db.js
│   │   ├── controllers/           # auth, incident, service
│   │   ├── middleware/            # auth, validate, errorHandler, rateLimiter
│   │   ├── models/                # User, Service, Incident
│   │   ├── routes/
│   │   ├── utils/                 # AppError, asyncHandler, token, escapeRegex, transitions
│   │   ├── validators/            # Zod schemas
│   │   ├── app.js                 # exported Express app
│   │   ├── server.js              # DB connect + listen
│   │   └── seed.js
│   ├── tests/                     # Jest + Supertest (memory MongoDB)
│   └── .env.example
├── docs/screenshots/
└── README.md
```

---

## 5. Setup & installation

### Prerequisites
- Node.js 20+ and npm 10+
- MongoDB 6+ running locally, in Docker, or an Atlas connection string

Start MongoDB locally if needed:

```bash
# Homebrew
brew services start mongodb-community

# or Docker
docker run -d --name opslog-mongo -p 27017:27017 mongo:7
```

### Install

```bash
git clone <your-repo-url> opslog
cd opslog
npm run install:all
```

### Environment

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env`:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/opslog
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=12h
JWT_COOKIE_NAME=opslog_token
CLIENT_URL=http://localhost:5173
```

Generate a strong secret with `openssl rand -hex 32`. In production the server refuses to start if
`JWT_SECRET` is shorter than 32 characters.

`client/.env` is optional in development because Vite proxies `/api` to the server:

```env
VITE_API_URL=/api
```

### Seed demo data

```bash
npm run seed
```

This **wipes** the `users`, `services`, and `incidents` collections in the configured database and inserts
2 users, 8 services, and 9 realistic incidents (resolved and active).

**Demo accounts**

| Role | Email | Password |
|---|---|---|
| Admin | `admin@opslog.dev` | `opslog-demo-123` |
| Responder | `responder@opslog.dev` | `opslog-demo-123` |

---

## 6. Running locally & tests

### Run both apps

```bash
npm run dev
```

- Client: http://localhost:5173
- API: http://localhost:5000/api (health check at `/api/health`)

Or run them separately:

```bash
npm --prefix server run dev
npm --prefix client run dev
```

The Vite dev server proxies `/api` to `127.0.0.1:5000`, so cookies are first-party during development.

### Production build

```bash
npm run build
```

### Automated tests

```bash
npm test
```

or

```bash
cd server && npm test
```

The suite uses Jest + Supertest against an in-memory MongoDB (`mongodb-memory-server`), so it does not
touch your development database. The first run downloads a MongoDB binary into the local cache.

**Current result: 3 suites, 25 tests passing.** Coverage includes:

- Registration, login, logout, session lookup, duplicate email, weak password.
- Mass-assignment rejection (`role: "admin"`).
- NoSQL operator injection rejection (`{"$ne": null}` → `400`).
- Incident create/list/filter/search/pagination, malformed ObjectId, unknown service.
- Forward-only status transitions, resolve-once behavior, locked resolved incidents.
- Delete authorization (reporter/admin only), dashboard stats and MTTR.
- Service CRUD, case-insensitive duplicate names, admin-only deletion, history guard.

### Manual edge cases worth trying

1. Log in, then try `GET /api/incidents?search=(` — the escaped regex must not crash the query.
2. Create an incident, move it to `identified`, then try to move it back to `investigating` (expect `409`).
3. Resolve an incident and confirm the timeline form is replaced by a locked notice.
4. Log in as the responder and confirm the service delete button is hidden and the API returns `403`.
5. Submit the login form with `email` set to `{"$gt": ""}` through a REST client (expect `400`).

---

## 7. Screenshots & demo

### Screenshots

| Sign in | Dashboard |
|---|---|
| ![Sign in](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-dashboard.png) |

| Incident timeline | Services |
|---|---|
| ![Incident detail](docs/screenshots/03-incident-detail.png) | ![Services](docs/screenshots/04-services.png) |

The screenshots were captured against the seeded dataset with a 1440×900 viewport.

### Screen recording

Add a 1–2 minute Loom (or GitHub-hosted MP4) link here before submitting:

> **Demo video:** `TODO — paste Loom/MP4 link`

Suggested 90-second walkthrough:
1. Sign in with the demo admin.
2. Point out the four KPIs and the seeded incident table.
3. Filter to `P1` and search for a service name.
4. Open an incident, post an `identified` update, then resolve it.
5. Register a service and show the empty/loading states.
6. Run `npm test` in a terminal and show the 25 passing tests.

---

## 8. AI development experience with Code0

I used the **frigga.code0** VS Code extension (CodeZero chat, Copilot Fusion / gpt-6-luna) as a
read-only reviewer, not an autopilot. I ran three prompts against the real files, then independently
verified every claim before changing code. Code0 did not edit files.

### Task 1 — Security audit of the API surface

- **Prompt:** "Review server/src/app.js and server/src/controllers/incident.controller.js as a senior
  application security engineer. Look specifically for: (1) NoSQL injection through request bodies or
  query strings, (2) ReDoS risk in search/filter handling, (3) mass-assignment gaps that could let a
  client change role, status, or ownership, (4) middleware ordering issues (body parsing vs
  sanitization, auth vs validation). For each finding, give severity, file:line, why it matters, and
  the smallest safe fix. If a control is already correct, say so explicitly. Do not edit files."
- **Code0 result:** No findings in the four categories. It confirmed that incident query inputs are
  validated and sort options are allowlisted; search input is regex-escaped; handlers select writable
  fields, derive ownership from the authenticated user, and enforce status transitions; and middleware
  order is correct (body parse → sanitize → routes, auth before validation).
- **What I verified:** Traced the same controls in `app.js`, `incident.routes.js`, `validate.js`, and
  `incident.controller.js`; confirmed the `escapeRegex` path used by search and the Zod allowlists for
  filters/sort. The existing injection and mass-assignment tests still pass.
- **Outcome:** No code change was needed. Existing 400/401/409 tests cover the reviewed paths.

### Task 2 — React hook review (race conditions / stale closures)

- **Prompt:** "Review client/src/hooks/useIncidents.js and client/src/hooks/useDebounce.js for
  correctness and performance. Check for: (1) request races when filters, search, sort, or page change
  quickly, (2) stale closures or missing cleanup, (3) unnecessary re-renders or effect loops from
  object/array dependencies, (4) pagination reset behavior when filters change. For each issue, give
  file:line, a concrete reproduction scenario, and the minimal fix. Confirm whether AbortController
  cleanup and primitive dependency arrays are handled correctly. Do not edit files."
- **Code0 result:** One MEDIUM issue: `Dashboard.jsx` reset `page` in an effect that ran *after*
  `useIncidents` had already started the request for the new filter on the old page. Repro: go to page 4,
  change status/severity/sort; a page-4 request starts, then the reset fires and page 1 is requested.
  The abort usually hides it, but a fast response can briefly render the wrong page. Code0 found no
  stale-closure or missing-cleanup issue: `useIncidents` aborts per request and ignores axios cancels;
  `useDebounce` clears its timer.
- **What I verified/fixed:** Confirmed the sequence in `useIncidents.js` and `Dashboard.jsx`; moved
  `setPage(1)` into `updateFilter` so the page and filter update in one render, and removed the
  reset effect. `clearFilters` already reset the page. Rebuilt the client successfully.
- **Outcome:** Commit `3d4cec9` — one request per filter change, no stale-page flash.

### Task 3 — Test-gap review (auth edge case)

- **Prompt:** "Review server/tests/auth.test.js. Duplicate-email registration and passwordHash leakage
  are already covered around lines 17–42, and the suite currently has 24 passing tests. Identify one
  additional high-value authentication edge case that is not covered, such as cookie behavior on
  logout, token expiry/tampering, case-insensitive email duplicates, or role escalation via
  registration. Give the exact test name, arrange/act/assert outline, and expected status code. Then
  suggest the smallest code change needed if the test exposes a real gap. Do not edit files."
- **Code0 result:** Recommended a tampered-token test: register a user, capture `opslog_token`, flip one
  character in the signature, call `GET /api/auth/me`, expect `401`. It noted the handler should already
  pass because `verifyToken` checks the signature/issuer and `requireAuth` maps failures to 401.
  Duplicate email, passwordHash leakage, case-insensitive email, and role escalation were already
  covered.
- **What I verified/fixed:** Added `rejects a tampered session token` to `server/tests/auth.test.js`;
  the test flips the last signature character and asserts `401`. Ran the suite: 25/25 passing.
- **Outcome:** Commit `86907d1` — the suite now covers present-but-invalid session tokens.

### What I kept from the session

Code0 stayed read-only; I made both changes myself and verified them with the test suite and a
production build. The review was useful for catching the pagination ordering bug and the missing
tampered-token case, while the security audit confirmed the existing controls rather than inventing
work.

---

## 9. Known limitations

- **Single-tenant.** There is no organization/team model; every authenticated user sees every service and
  incident. A real deployment would scope records by team or workspace.
- **Session model is simple.** One JWT cookie, no refresh-token rotation, revocation list, or CSRF token.
  `sameSite=strict` + a locked CORS origin cover the demo, but a production build should add CSRF
  protection and short-lived access tokens.
- **Resolved incidents are immutable.** There is no reopen or postmortem editing flow. This is deliberate
  for timeline integrity, but real teams usually need a bounded reopen policy.
- **Service deletion is history-aware but binary.** A service with any incident history cannot be deleted;
  there is no archive/soft-delete state.
- **Search is regex-based.** User input is escaped to avoid ReDoS, but large datasets should use a MongoDB
  text index or Atlas Search instead of regex scans.
- **Stats are computed on read.** MTTR and breakdowns are live aggregations. At scale they should be
  pre-aggregated or cached.
- **Rate limiting is in-memory.** Multiple API instances need a shared store such as Redis.
- **No realtime push.** The client refetches after mutations; it does not subscribe via WebSockets/SSE.
- **No attachments or integrations.** There are no runbooks, PagerDuty/Slack hooks, or file uploads.
- **Demo scale.** Seed data is realistic but small; pagination and indexes are validated by tests rather
  than production volumes.

---

## Scripts

| Command | Location | What it does |
|---|---|---|
| `npm run install:all` | root | Install server + client dependencies |
| `npm run dev` | root | Run API and Vite dev server together |
| `npm run seed` | root | Reset + seed the configured database |
| `npm test` | root | Run the server test suite |
| `npm run build` | root | Build the client |
| `npm --prefix server run dev` | root | API with nodemon |
| `npm --prefix client run dev` | root | Vite dev server |
