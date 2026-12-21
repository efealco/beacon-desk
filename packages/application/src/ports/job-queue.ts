/** A job handler. Failures are logged by the queue; they never reach the enqueuer. */
export type JobHandler = (payload: unknown) => Promise<void>

/**
 * Background work that runs outside a request. Server: pg-boss (survives restarts and runs
 * once across instances). Service Worker: an in-memory scheduler while the worker is alive.
 * Jobs must be idempotent: a job may run again after a crash.
 */
export interface JobQueue {
  /** Binds a handler to a job name. Call before `start`. */
  register(name: string, handler: JobHandler): void
  /** Runs the job once, as soon as the queue is started. */
  enqueue(name: string, payload?: unknown): Promise<void>
  /** Enqueues the job every `everyMs` milliseconds, starting with the first tick. */
  schedule(name: string, everyMs: number): Promise<void>
  start(): Promise<void>
  /** Stops schedules and workers. Pending in-memory jobs are dropped. */
  stop(): Promise<void>
}

/** Timer source, injected so tests can drive schedules deterministically. */
export interface JobTimer {
  setTimeout(callback: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
  setInterval(callback: () => void, ms: number): unknown
  clearInterval(handle: unknown): void
}
