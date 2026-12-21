import type { JobTimer } from '../ports/job-queue'

interface Timer {
  readonly id: number
  dueAt: number
  readonly interval: number | null
  readonly callback: () => void
}

/**
 * Virtual timers for tests. Nothing fires until `advance` moves time forward, so schedules
 * run deterministically and in order.
 */
export class ManualJobTimer implements JobTimer {
  private now = 0
  private nextId = 1
  private timers: Timer[] = []

  setTimeout(callback: () => void, ms: number): unknown {
    return this.add(callback, ms, null)
  }

  setInterval(callback: () => void, ms: number): unknown {
    return this.add(callback, ms, ms)
  }

  clearTimeout(handle: unknown): void {
    this.remove(handle)
  }

  clearInterval(handle: unknown): void {
    this.remove(handle)
  }

  /** Fires every timer that becomes due within `ms`, in due-time order. */
  advance(ms: number): void {
    const target = this.now + ms
    for (;;) {
      const due = this.timers.filter((t) => t.dueAt <= target).sort((a, b) => a.dueAt - b.dueAt)[0]
      if (!due) break
      this.now = due.dueAt
      if (due.interval === null) this.remove(due.id)
      else due.dueAt += due.interval
      due.callback()
    }
    this.now = target
  }

  /** Number of timers still armed. */
  get armed(): number {
    return this.timers.length
  }

  private add(callback: () => void, ms: number, interval: number | null): number {
    const timer: Timer = { id: this.nextId++, dueAt: this.now + ms, interval, callback }
    this.timers.push(timer)
    return timer.id
  }

  private remove(handle: unknown): void {
    this.timers = this.timers.filter((t) => t.id !== handle)
  }
}
