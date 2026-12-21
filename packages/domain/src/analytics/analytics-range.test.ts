import { describe, expect, it } from 'vitest'
import { AppError } from '../shared/errors'
import { resolveAnalyticsRange } from './analytics-range'

const NOW = new Date('2026-03-15T14:30:00.000Z')

function codeOf(fn: () => unknown): string {
  try {
    fn()
  } catch (error) {
    expect(error).toBeInstanceOf(AppError)
    return (error as AppError).code
  }
  throw new Error('expected a validation error')
}

describe('resolveAnalyticsRange', () => {
  it('defaults to the last 30 calendar days, both ends included, ending today (UTC)', () => {
    const range = resolveAnalyticsRange({}, NOW)
    expect(range.to).toBe('2026-03-15')
    expect(range.from).toBe('2026-02-14')
    expect(range.days).toBe(30)
    expect(range.startsAt).toEqual(new Date('2026-02-14T00:00:00.000Z'))
    expect(range.endsAt).toEqual(new Date('2026-03-16T00:00:00.000Z'))
  })

  it('keeps an explicit window and derives the instants from UTC midnight', () => {
    const range = resolveAnalyticsRange({ from: '2026-03-01', to: '2026-03-07' }, NOW)
    expect(range.days).toBe(7)
    expect(range.startsAt.toISOString()).toBe('2026-03-01T00:00:00.000Z')
    expect(range.endsAt.toISOString()).toBe('2026-03-08T00:00:00.000Z')
  })

  it('accepts a one-day range and the 180-day maximum', () => {
    expect(resolveAnalyticsRange({ from: '2026-03-15', to: '2026-03-15' }, NOW).days).toBe(1)
    const max = resolveAnalyticsRange({ from: '2025-09-17', to: '2026-03-15' }, NOW)
    expect(max.days).toBe(180)
  })

  it('uses today as the end when only from is given', () => {
    const range = resolveAnalyticsRange({ from: '2026-03-10' }, NOW)
    expect(range.to).toBe('2026-03-15')
    expect(range.days).toBe(6)
  })

  it('rejects a range longer than 180 days', () => {
    expect(codeOf(() => resolveAnalyticsRange({ from: '2025-09-16', to: '2026-03-15' }, NOW))).toBe(
      'analytics.invalid_range',
    )
  })

  it('rejects a start after the end', () => {
    expect(codeOf(() => resolveAnalyticsRange({ from: '2026-03-10', to: '2026-03-09' }, NOW))).toBe(
      'analytics.invalid_range',
    )
  })

  it.each([
    ['not a date', 'yesterday'],
    ['a timestamp', '2026-03-01T10:00:00Z'],
    ['an impossible day', '2026-02-30'],
    ['a day without padding', '2026-3-1'],
  ])('rejects %s', (_label, value) => {
    expect(codeOf(() => resolveAnalyticsRange({ from: value, to: '2026-03-15' }, NOW))).toBe(
      'analytics.invalid_range',
    )
  })
})
