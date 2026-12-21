import { describe, expect, it } from 'vitest'
import { cronFor } from './pg-boss-job-queue'

describe('cronFor', () => {
  it('maps whole-minute intervals to cron expressions', () => {
    expect(cronFor(60_000)).toBe('* * * * *')
    expect(cronFor(5 * 60_000)).toBe('*/5 * * * *')
  })

  it.each([30_000, 90_000, 0, 60 * 60_000])('rejects %i ms, which cron cannot express', (ms) => {
    expect(() => cronFor(ms)).toThrow(/whole minutes/)
  })
})
