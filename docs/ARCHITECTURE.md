# Architecture

Beacon Desk is an AI-assisted, multi-tenant helpdesk. Its defining constraint: **one backend
codebase runs in two places**.

- **Server runtime.** Node.js with real PostgreSQL. Started with Docker Compose or `npm run dev:server`.
- **Browser runtime.** A Service Worker with PGlite (PostgreSQL compiled to WebAssembly) on IndexedDB. This is what the static GitHub Pages demo uses.

The demo therefore runs the real API, the real use cases and the real SQL. It is not a mock.
The design exists to make that possible without `if (browser)` branches anywhere in the business
logic. Read [ADR 0001](adr/0001-one-backend-two-runtimes.md) first.

## Contents

1. [Layers and the dependency rule](#layers-and-the-dependency-rule)
2. [Workspaces](#workspaces)
3. [How a request flows](#how-a-request-flows)
4. [The two runtimes](#the-two-runtimes)
5. [Cross-cutting concerns](#cross-cutting-concerns)
6. [Data model](#data-model)
7. [Performance budget](#performance-budget)
8. [API reference](#api-reference)
9. [Accessibility](#accessibility)
10. [Testing strategy](#testing-strategy)
11. [Folder layout](#folder-layout)

## Layers and the dependency rule

This is a hexagonal ("ports and adapters") architecture. Each layer is a separate workspace
package, so the boundaries are real package boundaries and not just folder conventions.

```mermaid
flowchart TB
  subgraph Core["Core (pure, no I/O)"]
    domain["@beacon/domain<br/>entities, invariants, policies"]
    application["@beacon/application<br/>use cases + ports"]
  end
  subgraph Adapters
    db["@beacon/db<br/>Drizzle repositories, migrations, seed"]
    ai["@beacon/ai<br/>Claude adapters"]
    contracts["@beacon/contracts<br/>zod schemas + OpenAPI routes"]
    api["@beacon/api<br/>Hono HTTP delivery"]
  end
  subgraph Roots["Composition roots"]
    server["apps/server<br/>Node + PostgreSQL"]
    rb["@beacon/runtime-browser<br/>Service Worker + PGlite"]
  end
  web["apps/web<br/>React SPA"]

  application --> domain
  db --> application
  ai --> application
  contracts --> domain
  api --> application
  api --> contracts
  server --> api & db & ai
  rb --> api & db & ai
  web --> contracts
  web -. "import type only" .-> api
  web --> rb
```

**The dependency rule:** arrows point inward. `domain` depends on nothing. `application`
depends only on `domain`. Adapters depend on the core, and the core never depends on an adapter.
Only the composition roots know about concrete implementations.
`npm run check:boundaries` enforces this in CI (`scripts/check-boundaries.mjs`).

| Layer                                | Contains                                                                                                                 | Must not contain                                                                |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| **domain**                           | Entity types, factories (`openTicket`), state machines, policies (`canReadTicket`), permission matrix, `AppError`        | I/O, `Date.now()`, `crypto`, `fetch`, frameworks (lint-enforced)                |
| **application**                      | One class per use case, port interfaces, integration events, platform-neutral adapters (Web Crypto, in-memory event bus) | SQL, HTTP, React, Node-only APIs                                                |
| **contracts**                        | zod request/response schemas and `createRoute` definitions                                                               | Logic                                                                           |
| **db**                               | Drizzle schema, migrations, repository implementations, seed data                                                        | Business rules: they belong in the domain                                       |
| **ai**                               | Claude adapters implementing AI ports, plus deterministic demo adapters                                                  | Prompt-independent business rules                                               |
| **api**                              | Routers, auth middleware, presenters, error mapping                                                                      | Business logic: a handler validates, calls one use case and presents the result |
| **apps/server**, **runtime-browser** | Wiring only: pick adapters, build `Application`, host `api.fetch`                                                        | Business logic                                                                  |
| **apps/web**                         | UI, server-state caching, routing                                                                                        | Direct `fetch` calls outside `shared/api`                                       |

## Workspaces

| Workspace                  | Purpose                                                                                   | Entry                    |
| -------------------------- | ----------------------------------------------------------------------------------------- | ------------------------ |
| `packages/domain`          | Pure business model                                                                       | `src/index.ts`           |
| `packages/application`     | Use cases, ports, test doubles (`@beacon/application/testing`)                            | `src/application.ts`     |
| `packages/contracts`       | API schemas + OpenAPI                                                                     | `src/index.ts`           |
| `packages/db`              | Postgres via Drizzle; drivers in subpaths `@beacon/db/pglite`, `@beacon/db/node-postgres` | `src/unit-of-work.ts`    |
| `packages/ai`              | Claude integration                                                                        | `src/index.ts`           |
| `packages/api`             | `createApi({ application, runtime })` returns a Hono app with `fetch(Request)`            | `src/create-api.ts`      |
| `packages/runtime-browser` | `installServiceWorkerBackend(self, …)`                                                    | `src/browser-backend.ts` |
| `apps/server`              | Node composition root, config, HTTP hardening, (jobs)                                     | `src/composition.ts`     |
| `apps/web`                 | React 19, TanStack Router + Query, Tailwind v4                                            | `src/main.tsx`           |

The web app's feature folders each own one area: `features/tickets` (inbox, ticket detail, new request),
`features/knowledge` (knowledge base and help center), `features/members` (admin), `features/analytics`
(owner and admin dashboard) and `features/auth` (sign-in and sign-up). The inbox keeps its state in the URL (`inbox-search.ts`), so a view can be bookmarked.

Internal packages are consumed **as TypeScript source**. Every `exports` field points at
`src/*.ts`, so there is no build step between packages. Vite, Vitest and esbuild compile them
directly.

## How a request flows

`POST /api/tickets` from the web app, identical in both runtimes:

```mermaid
sequenceDiagram
  participant UI as React (features/tickets)
  participant C as shared/api/client (Hono RPC)
  participant H as Host (Node server or Service Worker)
  participant API as @beacon/api router
  participant UC as CreateTicket use case
  participant D as domain.openTicket
  participant UOW as DrizzleUnitOfWork
  participant PG as Postgres / PGlite

  UI->>C: useCreateTicket().mutate(body)
  C->>H: fetch /api/tickets (Bearer token)
  H->>API: api.fetch(request)
  API->>API: authenticate middleware → c.var.auth
  API->>API: zod validation (contracts) → 422 problem+json on failure
  API->>UC: execute(actor, input)
  UC->>UC: assertCan(actor, 'ticket:create')
  UC->>D: openTicket(input, clock.now())
  UC->>UOW: run(repos => repos.tickets.insert(ticket))
  UOW->>PG: BEGIN; INSERT; COMMIT
  UC-->>UC: events.publish(ticket.created)
  UC-->>API: Ticket (domain)
  API-->>C: 201 presentTicket(ticket)
  C-->>UI: typed TicketDto
```

## The two runtimes

Both composition roots build the same `Application` from the same adapters. Only the database
driver and the host differ:

| Concern    | Server (`apps/server/src/composition.ts`)               | Browser (`packages/runtime-browser/src/browser-backend.ts`)  |
| ---------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| Host       | `@hono/node-server`                                     | `fetch` event in a Service Worker                            |
| Database   | `pg.Pool` → PostgreSQL 17                               | PGlite (PostgreSQL in WASM) on IndexedDB                     |
| Migrations | `migrate(db)` on start-up                               | `migrate(db)` on first request                               |
| Seed       | When `SEED_DEMO_DATA=true`                              | Always (demo)                                                |
| Events     | `InMemoryEventBus` (single process)                     | `InMemoryEventBus` (single worker, shared by all tabs)       |
| AI         | Claude via `ANTHROPIC_API_KEY` env var, or demo adapter | Demo adapter, or the visitor's own key (kept in memory only) |
| Jobs       | pg-boss, `sla.scan` every minute (WP-2)                 | In-memory scheduler while the worker is alive (WP-2)         |

> **Keep the two composition roots in step.** A new port means a change in both files.
> That is intentional: it is the only place where the runtimes are allowed to differ.

Service Worker specifics, handled in `runtime-browser` and `apps/web/build/service-worker-plugin.ts`:

- **Bundling.** The worker is a classic, self-contained script at `<base>sw.js`, built with esbuild.
- **PGlite binaries.** `pglite.wasm`, `initdb.wasm` and `pglite.data` are served from `<base>pglite/` and compiled explicitly.
- **Base path.** `/beacon-desk/api/x` is rebased to `/api/x` before it reaches Hono, so the API never knows its deployment path.
- **First load.** The first visit waits for the worker to claim the page (`apps/web/src/runtime/backend.ts`). After that, cold boot is about 2–3 s and requests take about 5–20 ms.

## Cross-cutting concerns

### Errors

- Domain and application code throw `AppError(kind, code, message, details)`. The kinds are `validation`, `unauthenticated`, `forbidden`, `not_found`, `conflict` and `unavailable` (an upstream dependency is down or refusing; retry later).
- `api/src/middleware/error-handler.ts` maps each kind to a status: 422, 401, 403, 404, 409 and 503.
- Error bodies are [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) problem details (`application/problem+json`).
- `code` is stable and machine-readable (`ticket.invalid_subject`). The UI may switch on it.
- Request validation failures are `422 request.invalid` with an `issues` list.
- Unknown errors become a 500 with no internal detail.

### Authentication and authorization

- **Sessions.** Opaque 256-bit bearer tokens; only their SHA-256 is stored. Sessions last 7 days and are revoked on sign-out ([ADR 0003](adr/0003-bearer-token-sessions.md)).
- **Passwords.** PBKDF2-SHA256 at 600k iterations via Web Crypto, so the same code runs in Node and in the worker.
- **Actor.** The `authenticate` middleware resolves the token to an `Actor { userId, organizationId, role }`. Handlers get it with `requireActor(c)`.
- **Role permissions.** Use cases call `assertCan(actor, 'ticket:assign')`. The matrix lives only in `domain/src/identity/permissions.ts`.
- **Resource rules** live next to their entity, for example `canReadTicket`. A resource the actor may not see is reported as **404, never 403**, so its existence does not leak.

### Multi-tenancy

- Every tenant-owned table has `organization_id`.
- Every repository method takes the organization id, and every query filters on it. There is no unscoped finder.
- The organization comes from the session, never from the request body or URL.

### Transactions and events

- **Transactions.** Use cases reach repositories only through `uow.run(repos => …)`, so each use case is atomic by construction.
- **Events.** Integration events (`AppEvent` union in `application/src/events/app-event.ts`) are published **after** the unit of work commits. They carry ids, not entities.
- **Consumers.** Realtime updates (SSE) and background jobs subscribe to them.

### Realtime

`GET /api/events/stream` is a Server-Sent Events endpoint (`text/event-stream`) built with
Hono's `streamSSE`. It is the only realtime transport, and it works in both runtimes.

- **Framing.** The stream opens with `event: ready`. Each AppEvent then arrives as
  `event: <type>`, `data: <json>` and an incrementing `id:`. A `: keep-alive` comment is sent
  every 15 s to keep proxies from closing idle connections.
- **Who receives events.** Staff roles (`ticket:read-all`) receive every event of their
  organization. **Requesters receive `ready` and keep-alives only.** Events carry ids, not
  ownership, so filtering them for a requester would need a ticket lookup per event. Until that
  exists, requesters refresh when they navigate.
- **Unsubscribe.** The handler subscribes to the `EventSubscriber` port and unsubscribes in
  `stream.onAbort`, so a closed tab releases its listener.
- **No buffering.** Responses carry `cache-control: no-cache` and `x-accel-buffering: no`, so
  reverse proxies forward each event immediately.
- **Browser runtime.** The service worker returns the handler's `Response` directly. Its body is
  a `ReadableStream`, which the page reads as it arrives. The worker holds one bus, so events
  reach every open tab of the demo without a network hop.
- **Client.** `apps/web/src/shared/realtime/` opens the stream with `fetch` (not `EventSource`,
  which cannot send `Authorization`). It reconnects with exponential backoff and jitter (1 s to
  30 s) and stops on 401. Events invalidate TanStack Query keys through a registry that features
  extend (`features/tickets/live.ts`). After a reconnect, the client refetches everything, because
  events are not replayed.

**Scale-out.** The bus is process-local. Running several server instances needs a shared bus:
a `LISTEN/NOTIFY` adapter behind the same `EventPublisher` and `EventSubscriber` ports. Only the
composition root changes.

### Audit trail

Every committed AppEvent is written to `audit_events` by `RecordAuditEvent`, which
`startAuditRecorder` calls from a bus subscriber. The mapping lives in
`application/src/audit/audit-entry.ts` and is exhaustive over `AppEvent['type']`. Rows are
append-only and readable by owners and admins through `audit:read` ([ADR 0010](adr/0010-audit-recording.md)).

### Sign-in rate limiting

`RateLimiter` is an application port with an in-memory sliding window. The API applies it
as route middleware to sign-in and sign-up, keyed by client IP and by normalized email plus IP.
Each composition root decides the limiter: the server uses real limits, the browser uses
`NoOpRateLimiter` ([ADR 0011](adr/0011-sign-in-rate-limiting.md)).

### Time, ids, randomness

Never call `new Date()`, `crypto.randomUUID()` or `Math.random()` in domain or application
code. Use the `Clock` and `IdGenerator` ports. This keeps tests deterministic (`FixedClock`,
`SequentialIds`).

### Pagination

Keyset (cursor) pagination ordered by `(created_at DESC, id DESC)`, with matching composite
indexes. Use `toPage`, `encodeCursor` and `decodeCursor` from `application/src/shared/pagination.ts`.

### AI

AI features are adapters behind ports declared by the application layer (`application/src/ai/`).
`@beacon/ai` holds the Claude adapters and the deterministic demo adapters. They follow these rules:

- **Human approval.** AI output is a suggestion that a human approves ([ADR 0006](adr/0006-ai-suggestions-require-approval.md)). Accepting runs the normal tickets use case, so permissions, events and SLA timestamps still apply.
- **Structured outputs.** Responses are parsed with zod through the SDK's `messages.parse`. Refusals, truncation and invalid output are classified and recorded ([ADR 0008](adr/0008-ai-provider-and-failures.md)).
- **Usage logging.** Every call that returns a response writes an `ai_usage` row with tokens, latency and an estimated cost.
- **Provider.** `AiProvider` is asked for the active adapter on every call, so the runtime can switch between demo and Claude. The model name lives in one constant (`packages/ai/src/models.ts`).
- **Demo adapter.** A deterministic adapter makes the demo work without a key. Its output is labelled `provider: demo`.
- **Triggers.** `startAutoTriage` runs triage after each `ticket.created`, in the background. A failure is logged and never reaches the request that created the ticket.

### Analytics

The `analytics` module (`packages/application/src/analytics/`) answers one question for owners and admins:
how the support queue performed over a window. It has one use case, `getOverview`, which does the following:

1. Authorizes with `analytics:read` and validates the window (`resolveAnalyticsRange`, UTC days, at most 180).
2. Resolves each priority's SLA policy with `loadPolicyTable` (stored rows over the domain defaults).
3. Asks the `AnalyticsReader` port, bound to the same unit of work, for the aggregates.
4. Turns them into rates with the pure domain helpers `compliance` and `acceptanceRate`.

All aggregation happens in SQL (`analytics-repository.ts`): `generate_series` for day buckets,
`percentile_cont(0.5)` for medians, and `FILTER` counts for outcomes. The SLA rules mirror the domain
`slaStatus`, and PGlite contract tests check the two against each other on generated history. See
[ADR 0013](adr/0013-analytics-aggregates.md). The `/analytics` page reads the endpoint and refreshes on `ticket.*`
and `ai.*` events.

## Data model

Current tables:

- `organizations`
- `users`
- `memberships` (organization, user, role)
- `sessions`
- `tickets` (with `first_response_at` and `resolved_at`)
- `ticket_messages` (public replies and internal notes)
- `knowledge_articles`

`knowledge_articles` holds the knowledge base. Its `search_vector` is a stored generated column:
weights title `A`, tags `B` and body `C`, indexed with GIN. Tags go through the immutable wrapper
`knowledge_tags_text()`, because PostgreSQL rejects `array_to_string` in generated columns.

| Column                     | Type                  | Notes                                         |
| -------------------------- | --------------------- | --------------------------------------------- |
| `id`                       | `uuid`                | Primary key.                                  |
| `organization_id`          | `uuid`                | Tenant key. Every query filters by it.        |
| `title`, `body`            | `text`                | Markdown body, up to 50,000 characters.       |
| `status`                   | `text`                | `draft` or `published`.                       |
| `tags`                     | `text[]`              | Lowercase slugs, at most 10.                  |
| `author_id`                | `uuid`                | References `users`.                           |
| `created_at`, `updated_at` | `timestamptz`         | Newest-first listing uses `(created_at, id)`. |
| `published_at`             | `timestamptz`, null   | Set while the article is published.           |
| `search_vector`            | `tsvector`, generated | Read-only. Maintained by PostgreSQL.          |

SLA tables (WP-2):

- `sla_policies`: primary key `(organization_id, priority)`. Holds `first_response_minutes`, `resolution_minutes` and `updated_at`.
- `sla_notifications`: primary key `(ticket_id, target, level)`. Records each `sla.at_risk` or `sla.breached` the scan has emitted, so restarts and overlapping runs cannot repeat one.

`ai_suggestions` and `ai_usage` hold the AI assistance data (see [AI](#ai)). The [roadmap](ROADMAP.md) adds these tables:

- `audit_events` (WP-10, see below)

`audit_events` (WP-10) is append-only: `id`, `organization_id`, `actor_id` (null for system events), `action` (the AppEvent type), `subject_type`, `subject_id`, `summary`, `metadata` (jsonb, no secrets or bodies), `occurred_at`. Index `(organization_id, occurred_at desc, id desc)`.

| Table `ai_suggestions`                   | Type                  | Notes                                                           |
| ---------------------------------------- | --------------------- | --------------------------------------------------------------- |
| `id`, `organization_id`, `ticket_id`     | `uuid`                | Tenant key and ticket. Every query filters by organization.     |
| `kind`                                   | `text`                | `triage` or `reply`.                                            |
| `status`                                 | `text`                | `pending`, `accepted`, `rejected` or `failed`.                  |
| `payload`                                | `jsonb`               | Triage fields, reply body and citations, or `{error, message}`. |
| `provider`                               | `text`                | `claude` or `demo`.                                             |
| `created_at`, `decided_at`, `decided_by` | `timestamptz`, `uuid` | Audit trail of the decision.                                    |

`ai_usage` has one row per model call: `kind`, `provider`, `model`, `input_tokens`,
`output_tokens`, `latency_ms`, `estimated_cost_usd` (numeric 12,6) and `created_at`.

The rest of the conventions:

- **Migrations.** Generated by drizzle-kit (`npm run db:generate`) and inlined into `migrations.generated.ts`, so the worker can apply them without a file system.
- **Enumerations.** Stored as `text` and typed with `$type<…>()`. The domain owns the allowed values.
- **Timestamps.** Always `timestamptz`.

## Performance budget

The demo's first load is one HTML page, one entry chunk and the Service Worker that hosts the
backend. `npm run check:budget` (`scripts/check-bundle-budget.mjs`) runs after the web build in the
CI e2e job. It reads `apps/web/dist/.vite/manifest.json`, follows static imports from the HTML entry
and fails when their gzipped total exceeds **135 KiB**. Lazy routes are dynamic imports and are not
counted.

Measured on the demo build (`VITE_BASE=/beacon-desk/ VITE_API_MODE=browser`):

| Asset                                              |     Raw |    Gzip | Notes                                                                   |
| -------------------------------------------------- | ------: | ------: | ----------------------------------------------------------------------- |
| Initial JS (entry + static imports)                | 397 KiB | 123 KiB | Budget 135 KiB gzip. Before lazy routes: 132 kB gzip.                   |
| Initial CSS                                        |   42 kB |  8.2 kB | Not budgeted.                                                           |
| Lazy: about                                        | 10.9 kB |  3.7 kB | `AboutPage`, loaded on first visit.                                     |
| Lazy: knowledge list and article                   |  6.0 kB |  2.3 kB | `KnowledgePages`.                                                       |
| Lazy: API reference                                |  4.6 kB |  1.8 kB | `ApiDocsPage`.                                                          |
| Lazy: members, SLA settings, AI                    |  9.0 kB |  3.9 kB | Three chunks.                                                           |
| Service Worker `sw.js`                             |  1.7 MB |  0.4 MB | Fetched once, then cached by the worker.                                |
| PGlite `pglite.wasm`, `pglite.data`, `initdb.wasm` | 16.1 MB |  5.4 MB | Cold start cost. The boot splash in `index.html` shows while they load. |

Decisions behind the numbers:

- **Routes are lazy when they are not on the sign-in or inbox path.** The heavy pages are TanStack
  lazy routes (`lazyRouteComponent`). Barrel files must not re-export them, or the static graph pulls
  them back into the entry. The build warns about this (`INEFFECTIVE_DYNAMIC_IMPORT`).
- **The boot splash is static HTML.** Its markup and styles sit in `index.html`, so it paints before
  any JavaScript runs, while PGlite starts in the worker.
- **Most of the initial JS is the framework.** React, TanStack Router and Query, and the router's
  serializer are the static floor. Splitting the inbox further would save little.

## API reference

`/api-docs` is public and linked from the About page and the README. It renders the live
`/api/openapi.json`, which the Service Worker answers in the demo. The page is a small self-made view
(`apps/web/src/features/api-docs/`): operations grouped by their first tag, each one expandable with
parameters, request body types and responses. It makes no third-party requests.

Scalar was evaluated first. Its lazy chunk alone was about 4 MB raw and 1.2 MB gzip, which is too much
for a page that most visitors never open. See [ADR 0012](adr/0012-api-reference-without-scalar.md).

## Accessibility

- **Target.** WCAG 2.1 A and AA, plus the best-practice landmark rules. The end-to-end suite
  (`apps/web/e2e/a11y.spec.ts`) scans sign-in, sign-up, the inbox, ticket detail, the requester form,
  the knowledge list and article, members, SLA settings, the AI page, About, the API reference and the
  404 page, in light and dark themes. Serious and critical findings fail the run. Lower-impact findings
  are attached to the Playwright HTML report.
- **Contrast.** Text tokens in `apps/web/src/styles.css` must reach 4.5:1 on the surface, hover and 10%
  tint they sit on. Badge text uses the same tokens, so one change covers every badge.
- **Focus and keyboard.** The skip link moves focus to `#main`. Dialogs use the native `<dialog>` focus
  trap and return focus to their trigger. The inbox shortcut `Enter` does not take over a focused link
  or button.
- **Motion.** Reduced-motion users get the settled state immediately (global rule in `styles.css`).
  The axe scan runs with reduced motion so it measures settled colors.

## Testing strategy

| Level            | Where                                   | Runs on                                                                                         | Speed                |
| ---------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------- |
| Domain unit      | `packages/domain/**/*.test.ts`          | Pure functions                                                                                  | ms                   |
| Use case         | `packages/application/**/*.test.ts`     | `createTestContext()`: in-memory unit of work with real rollback, `FixedClock`, `SequentialIds` | ms                   |
| Adapter contract | `packages/db/**/*.test.ts`              | Real SQL on in-memory PGlite (`createTestDatabase()`)                                           | ~100 ms per database |
| HTTP             | `packages/api/**/*.test.ts`             | `api.request()` with full stack on PGlite, no network                                           | ~1 s                 |
| Runtime          | `packages/runtime-browser/**/*.test.ts` | Browser backend in Node                                                                         | ~1 s                 |
| Component        | `apps/web/src/**/*.test.tsx`            | jsdom + Testing Library                                                                         | ms                   |
| E2E              | `apps/web/e2e`                          | Production build, Service Worker, Chromium                                                      | ~10 s                |
| Server smoke     | CI `server` job                         | Built server against PostgreSQL 17                                                              | ~30 s                |

## Folder layout

```text
beacon-desk/
├─ AGENTS.md                    rules for contributors and coding agents (read first)
├─ docs/
│  ├─ ARCHITECTURE.md           this file
│  ├─ CONVENTIONS.md            code style + step-by-step recipes
│  ├─ ROADMAP.md                work packages and file ownership
│  ├─ SHARED_CHANGES.md         log of edits to shared registration points
│  └─ adr/                      architecture decision records
├─ packages/
│  ├─ domain/src/
│  │  ├─ shared/                errors, branded ids, text rules
│  │  ├─ identity/              roles, actor, permission matrix, user/session entities
│  │  └─ tickets/               ticket entity, lifecycle state machine, read policy
│  ├─ application/src/
│  │  ├─ application.ts         module registry (createApplication)
│  │  ├─ dependencies.ts        every port the app needs
│  │  ├─ ports/                 clock, ids, crypto, events, unit of work
│  │  ├─ events/                AppEvent union
│  │  ├─ shared/                pagination
│  │  ├─ platform/              Web-standard adapters shared by all runtimes
│  │  ├─ identity/ tickets/     <module>/{ports.ts, <use-case>.ts, <module>-module.ts, *.test.ts}
│  │  └─ testing/               in-memory store, FixedClock, seedMember, createTestContext
│  ├─ contracts/src/            common.ts + one file per module
│  ├─ db/
│  │  ├─ migrations/            drizzle-kit SQL (generated)
│  │  └─ src/{schema,repositories,drivers,seed,testing}/
│  ├─ ai/src/
│  ├─ api/src/{routes,middleware,presenters}/
│  └─ runtime-browser/src/
└─ apps/
   ├─ server/src/{config,composition,http,main}.ts
   └─ web/
      ├─ build/                 Vite plugins (service worker, SPA fallback)
      ├─ e2e/                   Playwright
      └─ src/
         ├─ app/                router, providers, shell
         ├─ runtime/            backend mode + service worker registration
         ├─ shared/{api,auth,ui}/
         ├─ features/<feature>/ api.ts (query hooks), pages, components
         └─ sw.ts               service worker entry
```
