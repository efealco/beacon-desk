# Beacon Desk

**An AI-assisted, multi-tenant helpdesk whose entire backend also runs in your browser.**

[![CI](https://github.com/efealco/beacon-desk/actions/workflows/ci.yml/badge.svg)](https://github.com/efealco/beacon-desk/actions/workflows/ci.yml)

**[Open the live demo →](https://efealco.github.io/beacon-desk/)** No sign-up; pick a demo user.

The demo is a static site on GitHub Pages, yet nothing in it is mocked. A Service Worker hosts
the real backend:

- the HTTP API (Hono, OpenAPI)
- the use cases and authorization rules
- **PostgreSQL itself**, compiled to WebAssembly (PGlite) and persisted in IndexedDB

The same code runs on Node.js against a regular PostgreSQL server in production. See
[ADR 0001](docs/adr/0001-one-backend-two-runtimes.md).

## Features

- **Ticket workflow.** Tickets with a status lifecycle, priorities, assignment, and customer vs. staff visibility.
- **Multi-tenancy and roles.** Workspaces with owner, admin, agent and requester roles. Every query is scoped to a tenant.
- **Sessions.** Bearer-token sessions; passwords hashed with PBKDF2 via Web Crypto.
- **Typed API.** OpenAPI 3.1 is generated from zod contracts, and the frontend client is type-checked against the server routes.
- **Errors.** RFC 9457 problem details everywhere.
- **Planned** ([roadmap](docs/ROADMAP.md)):
  - Conversations and internal notes.
  - Knowledge base with Postgres full-text search.
  - SLA timers and background jobs.
  - Realtime updates over SSE.
  - **Claude-powered triage and grounded reply drafts that a human approves.**
  - Analytics.

## Architecture

```mermaid
flowchart LR
  web["React SPA"] -->|"fetch /api"| host{{"Node server<br/>or Service Worker"}}
  host --> api["Hono API<br/>(contracts, auth)"] --> app["Use cases<br/>(application)"] --> domain["Domain<br/>(pure rules)"]
  app --> ports(("ports"))
  ports --> db["Drizzle repositories"] --> pg[("PostgreSQL<br/>or PGlite")]
  ports --> ai["Claude adapters"]
```

The architecture is hexagonal, and each layer is a workspace package. A dependency rule is
enforced in CI. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full picture and the
[decision records](docs/adr).

| Layer    | Tech                                                                      |
| -------- | ------------------------------------------------------------------------- |
| Frontend | React 19, TanStack Router + Query, Tailwind CSS v4, Vite                  |
| API      | Hono, `@hono/zod-openapi`, zod 4                                          |
| Data     | PostgreSQL 17 / PGlite, Drizzle ORM, SQL migrations                       |
| AI       | Claude (Anthropic SDK), structured outputs                                |
| Quality  | TypeScript (strict), Vitest, Playwright, ESLint, Prettier, GitHub Actions |
| Ops      | Docker, Docker Compose, GitHub Pages                                      |

## Run it

```bash
npm install
npm run dev            # http://localhost:5173: backend in a Service Worker, no database needed
```

To run against a real PostgreSQL:

```bash
docker compose up --build                 # PostgreSQL + API on http://localhost:8787/api
VITE_API_MODE=server npm run dev          # web app proxied to the API
```

The API reference is at `/api/openapi.json`. Run all checks with `npm run verify`, and the
browser tests with `npm run test:e2e`.

## Project layout

```text
packages/
  domain/            entities, invariants, permission matrix (pure TypeScript)
  application/       use cases, ports, in-memory test doubles
  contracts/         zod schemas + OpenAPI route definitions
  db/                Drizzle schema, migrations, repositories, demo seed
  ai/                Claude adapters
  api/               Hono app factory (runtime-agnostic)
  runtime-browser/   hosts the backend inside a Service Worker
apps/
  server/            Node composition root
  web/               React SPA
```

Contributing (people and agents): start with [AGENTS.md](AGENTS.md).

## License

MIT
