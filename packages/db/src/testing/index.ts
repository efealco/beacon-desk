import { createPgliteDatabase } from '../drivers/pglite'
import { migrate } from '../migrate'
import type { Database } from '../database'

/**
 * A fresh, migrated, in-memory Postgres per call. Real SQL, real constraints, ~100 ms.
 * Use it for repository and API tests; prefer @beacon/application/testing for use cases.
 */
export async function createTestDatabase(): Promise<{ db: Database; close: () => Promise<void> }> {
  const { db, client } = await createPgliteDatabase()
  await migrate(db)
  return { db, close: () => client.close() }
}
