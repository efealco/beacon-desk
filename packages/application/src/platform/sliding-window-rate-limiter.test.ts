import { describe, expect, it } from 'vitest'
import { FixedClock } from '../testing'
import { SlidingWindowRateLimiter } from './sliding-window-rate-limiter'

describe('SlidingWindowRateLimiter', () => {
  it('allows the limit inside the window and denies the next attempt with a retry time', async () => {
    const clock = new FixedClock(new Date('2026-01-01T00:00:00Z'))
    const limiter = new SlidingWindowRateLimiter({ limit: 2, windowSeconds: 60, clock })

    expect(await limiter.consume('a')).toEqual({ allowed: true, retryAfterSeconds: 0 })
    clock.advance(10_000)
    expect(await limiter.consume('a')).toEqual({ allowed: true, retryAfterSeconds: 0 })
    clock.advance(10_000)
    expect(await limiter.consume('a')).toEqual({ allowed: false, retryAfterSeconds: 40 })
  })

  it('frees a slot when the oldest attempt leaves the window', async () => {
    const clock = new FixedClock(new Date('2026-01-01T00:00:00Z'))
    const limiter = new SlidingWindowRateLimiter({ limit: 1, windowSeconds: 60, clock })
    await limiter.consume('a')
    clock.advance(59_000)
    expect((await limiter.consume('a')).allowed).toBe(false)
    clock.advance(1_000)
    expect((await limiter.consume('a')).allowed).toBe(true)
  })

  it('counts keys separately and does not count denied attempts', async () => {
    const clock = new FixedClock(new Date('2026-01-01T00:00:00Z'))
    const limiter = new SlidingWindowRateLimiter({ limit: 1, windowSeconds: 60, clock })
    expect((await limiter.consume('a')).allowed).toBe(true)
    expect((await limiter.consume('b')).allowed).toBe(true)
    expect((await limiter.consume('a')).allowed).toBe(false)
    clock.advance(60_000)
    expect((await limiter.consume('a')).allowed).toBe(true)
  })

  it('reset clears one key only', async () => {
    const clock = new FixedClock(new Date('2026-01-01T00:00:00Z'))
    const limiter = new SlidingWindowRateLimiter({ limit: 1, windowSeconds: 60, clock })
    await limiter.consume('a')
    await limiter.consume('b')
    await limiter.reset('a')
    expect((await limiter.consume('a')).allowed).toBe(true)
    expect((await limiter.consume('b')).allowed).toBe(false)
  })

  it('forgets keys whose attempts have all left the window', async () => {
    const clock = new FixedClock(new Date('2026-01-01T00:00:00Z'))
    const limiter = new SlidingWindowRateLimiter({ limit: 5, windowSeconds: 60, clock })
    for (let i = 0; i < 499; i += 1) await limiter.consume(`email:${String(i)}`)
    expect(limiter.size).toBe(499)
    clock.advance(61_000)
    await limiter.consume('email:fresh')
    expect(limiter.size).toBe(1)
  })
})
