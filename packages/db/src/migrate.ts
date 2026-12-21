import { sql } from 'drizzle-orm'
import { pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import type { Database } from './database'
import { migrations as bundledMigrations } from './migrations.generated'

/** Bookkeeping table. Deliberately not part of the app schema, so drizzle-kit ignores it. */
const migrationsTable = pgTable('__beacon_migrations', {
  tag: text('tag').primaryKey(),
  appliedAt: timestamp('applied_at', { withTimezone: true }).notNull().defaultNow(),
})

export interface Migration {
  readonly tag: string
  readonly statements: readonly string[]
}

/**
 * Applies pending migrations, each in its own transaction, and records them in
 * `__beacon_migrations`. Works with any driver because the SQL is bundled in code.
 */
export async function migrate(
  db: Database,
  migrations: readonly Migration[] = bundledMigrations,
): Promise<string[]> {
  await db.execute(
    sql`create table if not exists __beacon_migrations (tag text primary key, applied_at timestamptz not null default now())`,
  )
  const applied = await db.select({ tag: migrationsTable.tag }).from(migrationsTable)
  const done = new Set(applied.map((row) => row.tag))

  const appliedNow: string[] = []
  for (const migration of migrations) {
    if (done.has(migration.tag)) continue
    await db.transaction(async (tx) => {
      for (const statement of migration.statements) await tx.execute(sql.raw(statement))
      await tx.insert(migrationsTable).values({ tag: migration.tag })
    })
    appliedNow.push(migration.tag)
  }
  return appliedNow
}
