import {
  createApplication,
  InMemoryEventBus,
  randomIdGenerator,
  systemClock,
  WebCryptoPasswordHasher,
  webCryptoSessionTokens,
} from '@beacon/application'
import { createApi } from '@beacon/api'
import { DrizzleUnitOfWork, migrate, seedDemoData } from '@beacon/db'
import { createNodePostgresDatabase } from '@beacon/db/node-postgres'
import type { Config } from './config'

/**
 * Composition root of the Node runtime: the only place that picks concrete adapters.
 * Mirrors packages/runtime-browser/src/browser-backend.ts; keep the two in step.
 */
export async function compose(config: Config) {
  const { db, pool } = createNodePostgresDatabase(config.DATABASE_URL)

  const applied = await migrate(db)
  if (applied.length > 0) console.info(`[db] applied migrations: ${applied.join(', ')}`)

  const passwords = new WebCryptoPasswordHasher()
  if (config.SEED_DEMO_DATA && (await seedDemoData(db, { passwords, clock: systemClock }))) {
    console.info('[db] seeded the demo workspace')
  }

  const events = new InMemoryEventBus()
  const application = createApplication({
    uow: new DrizzleUnitOfWork(db),
    clock: systemClock,
    ids: randomIdGenerator,
    events,
    passwords,
    sessionTokens: webCryptoSessionTokens,
  })

  return {
    api: createApi({ application, runtime: 'server', events }),
    events,
    dispose: () => pool.end(),
  }
}
