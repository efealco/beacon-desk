# Beacon Desk

**An AI-assisted, multi-tenant helpdesk whose full backend runs in your browser.**

[![CI](https://github.com/efealco/beacon-desk/actions/workflows/ci.yml/badge.svg)](https://github.com/efealco/beacon-desk/actions/workflows/ci.yml)

**[Open the live demo →](https://efealco.github.io/beacon-desk/)** No sign-up: pick a demo user.

![The inbox: saved views, SLA timers on every ticket, and search](docs/screenshots/inbox.png)

## How the demo runs the whole backend in your browser

The demo is a static site on GitHub Pages, but nothing in it is mocked. A Service Worker hosts
the real backend, so every request goes through the same code that runs in production:

- the HTTP API (Hono, typed, with an OpenAPI 3.1 document)
- the use cases and authorization rules
- **PostgreSQL itself**, compiled to WebAssembly (PGlite) and persisted in IndexedDB

```mermaid
flowchart LR
  subgraph Browser
    page["React page<br/>TanStack Router + Query"]
    subgraph sw["Service Worker"]
      hono["Hono API<br/>routes, validation, auth"]
      uc["Use cases<br/>domain rules"]
      pglite[("PGlite<br/>PostgreSQL in WASM<br/>on IndexedDB")]
      hono --> uc --> pglite
    end
    page -- "fetch /api" --> hono
  end
  node["Node server<br/>@hono/node-server"] -. "same Hono app, same use cases" .-> uc
  node --> pg[("PostgreSQL 17")]
```

The page never talks to a server. In production the same Hono app and use cases run in a Node
process against PostgreSQL 17. Only the composition root differs. See
[ADR 0001](docs/adr/0001-one-backend-two-runtimes.md).

## Features

- **Inbox for agents.** Saved views (My tickets, Unassigned, Urgent, All open), filters, search
  and `j`/`k`/`Enter` keyboard navigation.
- **Conversation.** Public replies and internal notes. Requesters never see internal notes.
- **SLA policies and timers.** Per-priority first-response and resolution targets, live timers on
  each ticket, breach and at-risk alerts, and an admin page to edit the policies.
- **AI assistance with a human in the loop.** Triage suggestions and grounded reply drafts that
  cite knowledge-base articles. Nothing changes until an agent accepts a suggestion, and each
  suggestion is decided once ([ADR 0006](docs/adr/0006-ai-suggestions-require-approval.md)).
- **Knowledge base.** Articles with PostgreSQL full-text search, a help center for requesters, and
  suggestions while a requester types a new request.
- **Multi-tenancy and roles.** Workspaces with owner, admin, agent and requester roles. Every query
  is scoped to the organization taken from the session.
- **Realtime.** Server-Sent Events keep open tabs in step, in both runtimes.
- **Accessible.** Light and dark themes, WCAG 2.1 AA checks with axe in the end-to-end suite, and a
  skip link and keyboard support throughout.
- **API reference.** The live OpenAPI document, rendered at [`/api-docs`](https://efealco.github.io/beacon-desk/api-docs).

![Ticket detail with SLA timers and an AI triage suggestion](docs/screenshots/ticket-ai-triage.png)

![Analytics dashboard in dark mode: response times, SLA compliance and AI spend](docs/screenshots/analytics-dark.png)

### See the triage flow

![Sign in, open a ticket, suggest triage and accept it](docs/screenshots/triage-flow.gif)

### AI in the demo

The demo works without any key. Triage and reply drafts come from a deterministic demo adapter,
and every such result is labelled **Demo AI**. Visitors may paste their own Anthropic API key in
the AI assistant. The key is sent to the Service Worker and kept in its memory only: nothing
writes it to storage, and it is gone when the worker stops. The Claude calls are made from the
worker, so the key is sent to Anthropic and not to the GitHub Pages host.

On the Node server, the key comes from `ANTHROPIC_API_KEY` instead.

## Tech stack

| Layer    | Tech                                                                                |
| -------- | ----------------------------------------------------------------------------------- |
| Frontend | React 19, TanStack Router and Query, Tailwind CSS v4, Vite                          |
| API      | Hono (typed RPC), `@hono/zod-openapi`, zod, RFC 9457 problem details                |
| Data     | PostgreSQL 17 (Node) and PGlite (browser), Drizzle ORM, SQL migrations              |
| AI       | Claude through the Anthropic SDK with structured outputs, plus a deterministic demo |
| Quality  | TypeScript strict, Vitest, Testing Library, Playwright, axe-core, ESLint, Prettier  |
| Ops      | GitHub Actions, GitHub Pages, Docker and Docker Compose                             |

## Architecture

Beacon Desk uses hexagonal architecture. Each layer is a workspace package, and a dependency rule
is enforced in CI (`npm run check:boundaries`). The domain is pure: no I/O, no clock and no
randomness. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the layers, the request flow, the
data model and the performance budget, and browse the [decision records](docs/adr).

## Run it locally

Requirements: Node 22 (see `.nvmrc`).

```bash
npm install
npm run dev                   # http://localhost:5173, backend in a Service Worker, no database needed
```

To run against a real PostgreSQL 17 with Docker Compose:

```bash
docker compose up --build     # PostgreSQL and the API on http://localhost:8787/api
VITE_API_MODE=server npm run dev
```

To run the Node server against a database you already have, set the variables in
`apps/server/.env.example` (`DATABASE_URL` is required) in your environment.

```bash
npm run dev:server
```

## Testing

```bash
npm run verify       # format, lint, dependency rule, typecheck and all unit and integration tests
npm run test:e2e     # Playwright against the production build of the static demo
npm run check:budget # fails if the demo's initial JavaScript grows past its budget
npm run screenshots  # regenerates docs/screenshots/ from the same build
```

The integration tests run the real use cases against PGlite, and the HTTP tests call the Hono
app directly. The end-to-end suite runs the whole demo in a browser, including the accessibility
scan of every main page in light and dark themes.

## Project layout

```text
packages/
  domain/            entities, invariants, permission matrix (pure TypeScript)
  application/       use cases, ports, in-memory test doubles
  contracts/         zod schemas and OpenAPI route definitions
  db/                Drizzle schema, migrations, repositories, demo seed
  ai/                Claude adapters and the demo adapters
  api/               Hono app factory, runtime-agnostic
  runtime-browser/   hosts the backend inside a Service Worker
apps/
  server/            Node composition root
  web/               React SPA (also builds the static demo)
docs/                architecture, conventions, roadmap, ADRs, screenshots
```

Contributing (people and coding agents): start with [AGENTS.md](AGENTS.md).

## License

MIT. See [LICENSE](LICENSE).
