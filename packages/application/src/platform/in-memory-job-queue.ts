import type { JobHandler, JobQueue, JobTimer } from '../ports/job-queue'

const globalTimer: JobTimer = {
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
  setInterval: (callback, ms) => globalThis.setInterval(callback, ms),
  clearInterval: (handle) => globalThis.clearInterval(handle as ReturnType<typeof setInterval>),
}

interface PendingJob {
  readonly name: string
  readonly payload: unknown
}

/**
 * Process-local job queue driven by timers. It runs jobs one at a time, in FIFO order.
 * It has no persistence, so it fits the Service Worker runtime: jobs run only while the
 * worker is alive, and the next boot re-schedules them.
 */
export class InMemoryJobQueue implements JobQueue {
  private readonly handlers = new Map<string, JobHandler>()
  private readonly schedules = new Map<string, number>()
  private readonly timers: unknown[] = []
  private queue: PendingJob[] = []
  private running = false
  private draining: unknown = null

  constructor(private readonly timer: JobTimer = globalTimer) {}

  register(name: string, handler: JobHandler): void {
    this.handlers.set(name, handler)
  }

  async enqueue(name: string, payload: unknown = undefined): Promise<void> {
    if (!this.handlers.has(name)) throw new Error(`No handler registered for job "${name}".`)
    this.queue.push({ name, payload })
    this.scheduleDrain()
  }

  async schedule(name: string, everyMs: number): Promise<void> {
    if (!Number.isFinite(everyMs) || everyMs <= 0) {
      throw new Error(`Job "${name}" needs a positive interval.`)
    }
    this.schedules.set(name, everyMs)
    if (this.running) this.arm(name, everyMs)
  }

  async start(): Promise<void> {
    if (this.running) return
    this.running = true
    for (const [name, everyMs] of this.schedules) this.arm(name, everyMs)
    this.scheduleDrain()
  }

  async stop(): Promise<void> {
    this.running = false
    for (const handle of this.timers.splice(0)) this.timer.clearInterval(handle)
    if (this.draining !== null) this.timer.clearTimeout(this.draining)
    this.draining = null
    this.queue = []
  }

  private arm(name: string, everyMs: number): void {
    this.timers.push(this.timer.setInterval(() => void this.enqueue(name), everyMs))
  }

  private scheduleDrain(): void {
    if (!this.running || this.draining !== null) return
    this.draining = this.timer.setTimeout(() => void this.drain(), 0)
  }

  private async drain(): Promise<void> {
    this.draining = null
    for (let job = this.queue.shift(); job && this.running; job = this.queue.shift()) {
      const handler = this.handlers.get(job.name)
      try {
        await handler?.(job.payload)
      } catch (error) {
        console.error(`[jobs] job "${job.name}" failed`, error)
      }
    }
  }
}
