import type { Clock } from '../ports/clock'
import type { RateLimitDecision, RateLimiter } from '../ports/rate-limiter'

export interface SlidingWindowOptions {
  /** Attempts allowed inside one window. */
  readonly limit: number
  readonly windowSeconds: number
  /** Injected so tests can move time without sleeping. */
  readonly clock: Clock
}

/**
 * Sliding-window log in process memory: keeps the timestamps of recent allowed attempts per
 * key. Good for one server process; several instances need a shared store behind the same port.
 */
/** Stale keys are swept every this many calls, so attacker-chosen keys cannot grow memory. */
const SWEEP_EVERY = 500

export class SlidingWindowRateLimiter implements RateLimiter {
  private readonly attempts = new Map<string, number[]>()
  private readonly windowMs: number
  private callsSinceSweep = 0

  constructor(private readonly options: SlidingWindowOptions) {
    this.windowMs = options.windowSeconds * 1000
  }

  async consume(key: string): Promise<RateLimitDecision> {
    const now = this.options.clock.now().getTime()
    this.sweepIfDue(now)
    const recent = (this.attempts.get(key) ?? []).filter((at) => at > now - this.windowMs)

    if (recent.length >= this.options.limit) {
      this.attempts.set(key, recent)
      const oldest = recent[0] ?? now
      const retryAfterMs = oldest + this.windowMs - now
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) }
    }

    recent.push(now)
    this.attempts.set(key, recent)
    return { allowed: true, retryAfterSeconds: 0 }
  }

  async reset(key: string): Promise<void> {
    this.attempts.delete(key)
  }

  /** Number of keys currently tracked. Exposed for tests. */
  get size(): number {
    return this.attempts.size
  }

  private sweepIfDue(now: number): void {
    this.callsSinceSweep += 1
    if (this.callsSinceSweep < SWEEP_EVERY) return
    this.callsSinceSweep = 0
    for (const [key, times] of this.attempts) {
      const last = times[times.length - 1]
      if (last === undefined || last <= now - this.windowMs) this.attempts.delete(key)
    }
  }
}
