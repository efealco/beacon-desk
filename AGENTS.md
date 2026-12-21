# Working on Beacon Desk

Read this before you change anything. It applies to people and coding agents alike.

## Read first

1. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): layers, dependency rule, runtimes.
2. [docs/CONVENTIONS.md](docs/CONVENTIONS.md): code style and step-by-step recipes.
3. [docs/ROADMAP.md](docs/ROADMAP.md): your work package and the files you own.
4. The **tickets** module is the reference implementation. Copy its patterns.

## Commands

| Command                                                   | What it does                                                                                   |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm install`                                             | Install all workspaces (Node 22)                                                               |
| `npm run dev`                                             | Web app with the backend in a Service Worker (no database needed)                              |
| `npm run dev:server` + `VITE_API_MODE=server npm run dev` | Web app against the Node server (needs PostgreSQL; see `apps/server/.env.example`)             |
| `npm run verify`                                          | Format check, lint, dependency rule, typecheck, all unit/integration tests                     |
| `npx vitest run --project <name>`                         | One package's tests (`domain`, `application`, `db`, `api`, `runtime-browser`, `server`, `web`) |
| `npm run test:e2e`                                        | Playwright against the production build of the static demo                                     |
| `npm run db:generate`                                     | Generate a SQL migration from the Drizzle schema, and the manifest                             |

## Hard rules

1. **English only.** Code, comments, docs, UI text and commit messages are all in English.
2. **Respect the dependency rule.** `npm run check:boundaries` must pass. The domain has no I/O, no clock and no randomness.
3. **No business logic outside domain and application.** Route handlers, repositories, React components and composition roots only translate and wire.
4. **Scope by tenant.** Every query on tenant data filters by `organizationId` taken from the `Actor`, never from user input.
5. **Authorize in the use case.** Call `assertCan` or a resource policy. Return 404 for resources the actor may not see.
6. **Both runtimes.** If you add a port, wire it in both `apps/server/src/composition.ts` and `packages/runtime-browser/src/browser-backend.ts`. If something cannot run in a Service Worker, stop and flag it.
7. **Secrets.** Never commit or bundle a secret or API key, and never log one.
8. **Tests are part of the change.**
   - Domain rules need unit tests.
   - Use cases need application tests: happy path, forbidden, invalid, tenant isolation.
   - New SQL needs a PGlite contract test.
   - Endpoints need HTTP tests.
   - User journeys need an e2e test.
9. **Definition of done:** `npm run verify` passes, `npm run test:e2e` passes if you touched the web app, and docs and the OpenAPI summaries describe the change.

## Parallel work protocol

- **Own your files.** Each work package owns the files listed in ROADMAP.md. Do not edit files another WP owns. If you need a change there, note it in your final report.
- **Registration points.** Every WP may touch these shared files, with **append-only, minimal** edits: add your line and do not reorder or reformat existing lines.
  - `packages/domain/src/index.ts`
  - `packages/domain/src/identity/permissions.ts` (new permissions only)
  - `packages/application/src/application.ts`, `dependencies.ts`, `index.ts`
  - `packages/application/src/ports/unit-of-work.ts`
  - `packages/application/src/events/app-event.ts`
  - `packages/application/src/testing/in-memory-store.ts`
  - `packages/db/src/schema/index.ts`, `src/unit-of-work.ts`, `src/index.ts`, `src/seed/seed-demo.ts`
  - `packages/contracts/src/index.ts`
  - `packages/api/src/create-api.ts`
  - `apps/web/src/app/router.tsx`, `apps/web/src/app/AppShell.tsx` (navigation entries)
  - `apps/server/src/composition.ts`, `packages/runtime-browser/src/browser-backend.ts`
- **Log shared edits.** Record every edit to a registration point in `docs/SHARED_CHANGES.md` (one line: WP, file, what).
- **Migrations.** Generate them with `npm run db:generate`. Parallel branches will produce conflicting migration numbers; the integrator regenerates them at merge time, so do not hand-edit migrations to avoid that.
- **Commits.** Small Conventional Commits on your branch. Do not push to `main`.
