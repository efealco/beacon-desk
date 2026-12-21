import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import type * as schema from './schema'

export type Schema = typeof schema

/**
 * Driver-agnostic handle. Both `drizzle-orm/node-postgres` and `drizzle-orm/pglite`
 * produce a `PgDatabase`, and so does a transaction. Repositories accept this type,
 * which is what lets one repository implementation serve both runtimes.
 */
export type Database = PgDatabase<PgQueryResultHKT, Schema>
