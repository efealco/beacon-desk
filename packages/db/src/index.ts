// Public surface of @beacon/db. Drivers live in subpath exports so the browser bundle
// never pulls in `pg`, and the server never pulls in PGlite:
//   @beacon/db/pglite         -> embedded Postgres (browser, tests)
//   @beacon/db/node-postgres  -> PostgreSQL over TCP (server)
export type { Database, Schema } from './database'
export { migrate, type Migration } from './migrate'
export { createRepositories, DrizzleUnitOfWork } from './unit-of-work'
export { seedDemoData, type SeedDependencies } from './seed/seed-demo'
export * from './seed/demo-data'
export * as schema from './schema'
