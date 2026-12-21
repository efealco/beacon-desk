import { PgBoss } from 'pg-boss'
import type { JobHandler, JobQueue } from '@beacon/application'

/**
 * JobQueue on pg-boss. Jobs live in the `pgboss` schema of the application database, so a
 * schedule runs once across instances and survives restarts.
 */
export class PgBossJobQueue implements JobQueue {
  private boss: PgBoss | null = null
  private readonly handlers = new Map<string, JobHandler>()
  private readonly schedules = new Map<string, number>()

  constructor(private readonly connectionString: string) {}

  register(name: string, handler: JobHandler): void {
    this.handlers.set(name, handler)
  }

  async enqueue(name: string, payload?: unknown): Promise<void> {
    await this.requireBoss().send(name, toPayload(payload))
  }

  async schedule(name: string, everyMs: number): Promise<void> {
    this.schedules.set(name, everyMs)
    if (this.boss) await this.boss.schedule(name, cronFor(everyMs), {})
  }

  async start(): Promise<void> {
    if (this.boss) return
    const boss = new PgBoss({ connectionString: this.connectionString })
    boss.on('error', (error: Error) => console.error('[jobs] pg-boss error', error))
    await boss.start()
    this.boss = boss

    for (const [name, handler] of this.handlers) {
      await boss.createQueue(name)
      await boss.work<unknown>(name, async (jobs) => {
        for (const job of jobs) await handler(job.data)
      })
    }
    for (const [name, everyMs] of this.schedules) {
      await boss.schedule(name, cronFor(everyMs), {})
    }
  }

  async stop(): Promise<void> {
    const boss = this.boss
    this.boss = null
    await boss?.stop({ graceful: true })
  }

  private requireBoss(): PgBoss {
    if (!this.boss) throw new Error('The job queue is not started.')
    return this.boss
  }
}

/** pg-boss schedules are cron expressions, so intervals must be whole minutes up to 59. */
export function cronFor(everyMs: number): string {
  const minutes = everyMs / 60_000
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 59) {
    throw new Error(
      `Job intervals on the server must be 1 to 59 whole minutes (got ${everyMs} ms).`,
    )
  }
  return minutes === 1 ? '* * * * *' : `*/${minutes} * * * *`
}

const toPayload = (payload: unknown): object =>
  typeof payload === 'object' && payload !== null ? payload : {}
