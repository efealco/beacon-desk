# Shared changes log

One line per edit to a registration point listed in [AGENTS.md](../AGENTS.md#parallel-work-protocol).
The integrator uses this when merging parallel work packages.

| WP   | File                                                  | Change                                                                                                                                                                                                |
| ---- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WP-0 | (all)                                                 | Initial registration points created                                                                                                                                                                   |
| WP-5 | `packages/domain/src/index.ts`                        | Appended exports for `identity/organization-name`, `identity/password-policy`, `members/member-rules`                                                                                                 |
| WP-5 | `packages/application/src/application.ts`             | Added `members: createMembersModule(deps)` to the facade                                                                                                                                              |
| WP-5 | `packages/application/src/index.ts`                   | Appended type exports for sign-up and members inputs and the `Member` type                                                                                                                            |
| WP-5 | `packages/application/src/events/app-event.ts`        | Added `member.added`, `member.updated`, `member.removed` to `AppEvent` (and the `Role`/`UserId` import)                                                                                               |
| WP-5 | `packages/application/src/testing/in-memory-store.ts` | Added `findBySlug`, `findManyByIds`, `listForOrganization`, membership `update`/`delete`, session `deleteForMember` to the in-memory repositories (no new repository, so `Repositories` is unchanged) |
| WP-5 | `packages/contracts/src/index.ts`                     | Appended `export * from './members'`                                                                                                                                                                  |
| WP-5 | `packages/api/src/create-api.ts`                      | Mounted `membersRoutes` in `buildRoutes` (one chained `.route` per line)                                                                                                                              |
| WP-5 | `packages/db/src/seed/demo-data.ts`                   | Appended persona "Jonas Weber" (admin, `…000105`) to `DEMO_PERSONAS`; `apps/web` mirror deliberately not updated                                                                                      |
