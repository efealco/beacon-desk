import {
  createApplication,
  InMemoryEventBus,
  randomIdGenerator,
  startAutoTriage,
  systemClock,
  WebCryptoPasswordHasher,
  webCryptoSessionTokens,
} from '@beacon/application'
import { createApi } from '@beacon/api'
import { DrizzleUnitOfWork, migrate, seedDemoData } from '@beacon/db'
import { createNodePostgresDatabase } from '@beacon/db/node-postgres'
import { registerSlaJobs } from '@beacon/application'
import { SwitchableAiProvider } from '@beacon/ai'
import type { Config } from './config'
import { PgBossJobQueue } from './jobs/pg-boss-job-queue'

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

  // Claude when the server has a key, otherwise the deterministic demo adapters.
  const ai = new SwitchableAiProvider('server')
  if (config.ANTHROPIC_API_KEY) ai.useClaude(config.ANTHROPIC_API_KEY)
  console.info(`[ai] provider: ${ai.current().kind}`)

  const events = new InMemoryEventBus()
  const application = createApplication({
    uow: new DrizzleUnitOfWork(db),
    clock: systemClock,
    ids: randomIdGenerator,
    events,
    passwords,
    sessionTokens: webCryptoSessionTokens,
    ai,
  })
  startAutoTriage(application, events)

  const jobs = new PgBossJobQueue(config.DATABASE_URL)
  await registerSlaJobs(jobs, application.sla, config.SLA_SCAN_INTERVAL_SECONDS * 1000)
  await jobs.start()

  return {
    api: createApi({ application, runtime: 'server', events }),
    events,
    dispose: async () => {
      await jobs.stop()
      await pool.end()
    },
  }
}
