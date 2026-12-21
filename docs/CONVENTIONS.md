# Conventions and recipes

These rules keep a codebase written by several people and agents in parallel looking like one
author wrote it. When in doubt, copy the **tickets** module: it is the reference
implementation for every layer.

## Code style

- **Language.** Everything is English: code, comments, docs, commit messages, UI copy.
- **Formatting.** Prettier (single quotes, no semicolons, width 100) and ESLint `strict`.
  - Run `npm run format` before committing.
  - Never disable a lint rule inline without a comment explaining why.
- **Naming**:
  - Files are `kebab-case.ts`. React components are `PascalCase.tsx`, one exported component per file.
  - A use case is a verb phrase class (`CreateTicket`, `AssignTicket`) with a single `execute(actor, input)` method.
  - Ports are nouns (`TicketRepository`, `Clock`). Adapters are prefixed with their technology: `DrizzleTicketRepository`, `ClaudeTicketTriager`, `WebCryptoPasswordHasher`.
  - Booleans read as questions: `isStaff`, `canReadTicket`, `hasMore`.
- **Functions** do one thing and stay short (under ~30 lines). Prefer early returns over nesting.
- **Immutability.** Entities are `readonly` interfaces. A state change returns a new value (`changeStatus(ticket, 'open', now)`).
- **No `any`.** Use `unknown` and narrow it. The only casts allowed are at trust boundaries, such as branded id helpers.
- **Comments** explain _why_, not _what_. Every exported port, use case and non-obvious function gets a one-line JSDoc.
- **Errors.** Throw `AppError` via the helpers (`validationError`, `forbidden`, `notFound`, `conflict`, `unauthenticated`). Every code is a dotted `module.reason` string.
- **Imports.** Use type-only imports for types (lint-enforced). Never deep-import another package's internals: use its `index.ts` or a declared subpath export.
- **Size.** Files stay under 300 lines (lint warning). Split by responsibility before then.

## Module anatomy (backend)

A module (`tickets`, `knowledge`, `sla`, …) has one folder per layer:

```text
packages/domain/src/<module>/         <entity>.ts, <entity>-policy.ts, *.test.ts
packages/application/src/<module>/    ports.ts, <use-case>.ts, <module>-module.ts, <module>.test.ts
packages/db/src/schema/<module>.ts
packages/db/src/repositories/<module>-repository.ts
packages/contracts/src/<module>.ts
packages/api/src/routes/<module>.ts
packages/api/src/presenters/<module>.ts       (or presenters.ts for small modules)
```

## Recipe: add a use case

1. **Domain first.** Add or extend pure functions and invariants in `packages/domain/src/<module>/`, with unit tests.
2. **Ports.** Declare any repository methods you need in `packages/application/src/<module>/ports.ts`.
3. **Use case.** Write the class:

   ```ts
   export class AssignTicket {
     constructor(private readonly deps: ApplicationDependencies) {}

     async execute(actor: Actor, input: AssignTicketInput): Promise<Ticket> {
       assertCan(actor, 'ticket:assign')                       // 1. authorize
       const ticket = await this.deps.uow.run(async (repos) => { // 2. one transaction
         const current = await repos.tickets.findById(actor.organizationId, input.ticketId)
         if (!current) throw notFound('ticket', input.ticketId)
         const next = assignTicket(current, input.assigneeId, this.deps.clock.now()) // 3. domain rule
         await repos.tickets.update(next)
         return next
       })
       this.deps.events.publish({ type: 'ticket.updated', … })  // 4. after commit
       return ticket
     }
   }
   ```

4. **Register.** Add the use case to `<module>-module.ts`.
5. **Test.** Write tests with `createTestContext()` and `seedMember()`. Cover the happy path, the authorization failure, the validation failure and tenant isolation.

## Recipe: add a table / repository

1. **Schema.** Add a `pgTable` in `packages/db/src/schema/<module>.ts` and export it from `schema/index.ts`.
   - Tenant tables need `organization_id uuid not null references organizations(id) on delete cascade`.
   - Add indexes that match your queries.
2. **Migration.** Run `npm run db:generate`, then commit the SQL, the `meta/` folder and `migrations.generated.ts`.
   - Never edit a migration that is already on `main`. Add a new one.
3. **Repository.** Implement it in `packages/db/src/repositories/` with a `toX(row)` mapper to the domain type. Scope every query by `organizationId`.
4. **Registration.** Register the repository in:
   - `application/src/ports/unit-of-work.ts` (`Repositories`)
   - `db/src/unit-of-work.ts` (`createRepositories`)
   - `application/src/testing/in-memory-store.ts`
5. **Contract test.** Add a test in `packages/db` that runs the real use case against PGlite.

## Recipe: add an endpoint

1. **Contract.** Define the schemas and `createRoute` in `packages/contracts/src/<module>.ts`.
   - Use `errorResponses` for errors and `bearerAuth` for security.
   - Re-export from `contracts/src/index.ts`.
2. **Presenter.** Add one in `api/src/presenters/` that maps domain to wire format, with dates as ISO strings.
3. **Router.** Create it in `api/src/routes/<module>.ts` with `createRouter().openapi(route, handler)`. Chain the `.openapi` calls so types flow to the web client.
   - A handler only parses input, calls one use case and presents the result.
4. **Registration.** Mount the router in `api/src/create-api.ts` (`buildRoutes`).
5. **Tests.** Write HTTP tests with `api.request()`. See `api/src/api.test.ts`.

The OpenAPI document at `/api/openapi.json` updates automatically.

## Recipe: add a frontend feature

1. **Folder.** Create `apps/web/src/features/<feature>/`. It holds:
   - `api.ts`: query-key factory plus `useX` / `useCreateX` hooks built on `api` + `unwrap`.
   - Page components (`XPage.tsx`) and smaller components.
   - Tests (`*.test.tsx`).
2. **Server state.** It lives only in TanStack Query. Invalidate with the key factory after mutations. Never copy server data into React state.
3. **UI.** Use `shared/ui` primitives and the semantic color tokens in `styles.css`. Never use raw palette colors.
4. **Route.** Add it in `app/router.tsx` and a navigation entry in `app/AppShell.tsx`.
5. **Accessibility.** Every control has a label, lists have accessible names, and errors use `role="alert"`. E2E tests select by role and label, never by CSS class.
6. **E2E.** Add a Playwright spec when the feature adds a user journey.

## Commits

[Conventional Commits](https://www.conventionalcommits.org): `feat(tickets): assign tickets to agents`,
`fix(db): scope ticket list by organization`, `docs: …`, `test: …`, `refactor: …`, `chore: …`.
Keep commits small and focused. `npm run verify` must pass on every commit.
