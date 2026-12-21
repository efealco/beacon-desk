export interface RateLimitDecision {
  readonly allowed: boolean
  /** Whole seconds until another attempt is allowed. 0 when `allowed` is true. */
  readonly retryAfterSeconds: number
}

/**
 * Counts attempts per key within a window. One instance guards one policy (for example
 * "5 per 15 minutes per email and IP"). Keys are opaque strings chosen by the caller.
 */
export interface RateLimiter {
  /** Records one attempt when it is allowed. A denied attempt is not counted. */
  consume(key: string): Promise<RateLimitDecision>
  /** Forgets the attempts of one key, e.g. after a successful sign-in. */
  reset(key: string): Promise<void>
}
