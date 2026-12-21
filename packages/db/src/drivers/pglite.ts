import { PGlite, type PGliteOptions } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import type { Database } from '../database'
import * as schema from '../schema'

export interface PgliteDatabase {
  readonly db: Database
  readonly client: PGlite
}

/** Embedded Postgres (WASM). Used by the browser runtime and by tests. */
export async function createPgliteDatabase(options: PGliteOptions = {}): Promise<PgliteDatabase> {
  const client = await PGlite.create(options)
  const db: Database = drizzle({ client, schema })
  return { client, db }
}
