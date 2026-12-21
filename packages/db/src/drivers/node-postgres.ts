import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import type { Database } from '../database'
import * as schema from '../schema'

export interface NodePostgresDatabase {
  readonly db: Database
  readonly pool: pg.Pool
}

/** Real PostgreSQL over TCP. Used by the Node server. */
export function createNodePostgresDatabase(connectionString: string): NodePostgresDatabase {
  const pool = new pg.Pool({ connectionString, max: 10 })
  const db: Database = drizzle({ client: pool, schema })
  return { pool, db }
}
