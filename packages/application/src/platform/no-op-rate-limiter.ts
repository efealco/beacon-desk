import type { RateLimitDecision, RateLimiter } from '../ports/rate-limiter'

const ALLOWED: RateLimitDecision = { allowed: true, retryAfterSeconds: 0 }

/**
 * Allows everything. The browser runtime passes it explicitly: a visitor limiting their own
 * sign-ins in their own worker protects nobody.
 */
export class NoOpRateLimiter implements RateLimiter {
  async consume(): Promise<RateLimitDecision> {
    return ALLOWED
  }

  async reset(): Promise<void> {}
}
