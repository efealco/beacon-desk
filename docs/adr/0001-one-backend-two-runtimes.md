# 0001: One backend codebase, two runtimes

**Status:** accepted

## Context

The project must be a real full-stack application: an HTTP API, business rules, authorization
and PostgreSQL. It must also be fully usable as a static demo on GitHub Pages, which cannot run a
server. The usual workaround, a mocked API in the frontend (MSW or fixtures), demonstrates
nothing about the backend and drifts from the real one.

## Decision

The backend is written once, against Web-standard APIs only: `Request`/`Response`, Web Crypto
and `fetch`. It runs in two hosts:

- **Server.** Node.js with `@hono/node-server`, on PostgreSQL through `pg`.
- **Browser.** A Service Worker intercepts `<base>api/*`. The same Hono app runs there, on
  PGlite (PostgreSQL compiled to WebAssembly) persisted to IndexedDB.

Only the composition roots differ. A spike confirmed the browser runtime before we committed to it:

- PGlite boots inside a Service Worker.
- Data persists across reloads.
- Cold start is about 2.7 s and warm requests take about 5–20 ms.

## Consequences

- The demo exercises the real code paths: validation, authorization, SQL constraints, transactions.
- The same SQL dialect runs everywhere, so there is no SQLite/Postgres mismatch. Repository tests run on in-memory PGlite in milliseconds.
- **Constraint.** Backend code must not use Node-only APIs (`node:crypto`, `fs`, `Buffer`). Lint, TypeScript `lib` settings and the runtime-browser tests catch violations.
- **Constraint.** The Service Worker can be stopped by the browser when idle. State lives in the database, never in worker memory, except caches that can be rebuilt.
- Each tab of the demo shares one worker, and therefore one database and one event bus. Realtime updates work across tabs for free.
- Horizontal scaling of the server needs a shared event bus (Postgres `LISTEN/NOTIFY`) in place of the in-memory one. The port makes that a one-adapter change.
