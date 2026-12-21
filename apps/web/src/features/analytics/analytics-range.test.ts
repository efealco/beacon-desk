import { describe, expect, it } from 'vitest'
import { parseRangeDays, windowFor } from './analytics-range'
import { formatMinutes, formatRate } from './format'
import { niceCeiling } from './chart-scale'

describe('range helpers', () => {
  it('accepts the offered windows and falls back to 30 days', () => {
    expect(parseRangeDays('7')).toBe(7)
    expect(parseRangeDays(90)).toBe(90)
    expect(parseRangeDays('14')).toBe(30)
    expect(parseRangeDays(undefined)).toBe(30)
  })

  it('computes an inclusive UTC window ending today', () => {
    expect(windowFor(7, new Date('2026-03-15T23:30:00.000Z'))).toEqual({
      from: '2026-03-09',
      to: '2026-03-15',
    })
    expect(windowFor(30, new Date('2026-03-15T08:00:00.000Z'))).toEqual({
      from: '2026-02-14',
      to: '2026-03-15',
    })
  })
})

describe('formatting', () => {
  it('shows durations in the largest sensible units', () => {
    expect(formatMinutes(null)).toBe('—')
    expect(formatMinutes(45.4)).toBe('45 min')
    expect(formatMinutes(200)).toBe('3 h 20 min')
    expect(formatMinutes(180)).toBe('3 h')
    expect(formatMinutes(2 * 1440 + 4 * 60)).toBe('2 d 4 h')
    expect(formatMinutes(3 * 1440)).toBe('3 d')
  })

  it('rounds rates to whole percentages and shows a dash for no data', () => {
    expect(formatRate(null)).toBe('—')
    expect(formatRate(2 / 3)).toBe('67%')
    expect(formatRate(1)).toBe('100%')
  })
})

describe('niceCeiling', () => {
  it.each([
    [0, 1],
    [1, 1],
    [1.4, 2],
    [3, 5],
    [7, 10],
    [11, 20],
    [480, 500],
    [5000, 5000],
  ])('maps %s to %s', (value, expected) => {
    expect(niceCeiling(value)).toBe(expected)
  })
})
