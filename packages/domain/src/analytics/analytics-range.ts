import { validationError } from '../shared/errors'

/** Default window: the last 30 days, inclusive. The API accepts at most 180 days. */
export const ANALYTICS_RANGE = { defaultDays: 30, maxDays: 180 } as const

const DAY_MS = 86_400_000
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

export interface AnalyticsRangeInput {
  /** First day, `YYYY-MM-DD` (UTC). Defaults to 29 days before `to`. */
  readonly from?: string
  /** Last day, `YYYY-MM-DD` (UTC). Defaults to today. */
  readonly to?: string
}

/**
 * A validated reporting window. Days are UTC calendar days, so buckets and the SQL
 * aggregates agree regardless of the server's or the browser's time zone.
 */
export interface AnalyticsRange {
  readonly from: string
  readonly to: string
  /** Number of calendar days, both ends included. */
  readonly days: number
  /** Inclusive start instant: UTC midnight of `from`. */
  readonly startsAt: Date
  /** Exclusive end instant: UTC midnight after `to`. */
  readonly endsAt: Date
}

/**
 * Resolves and validates a requested window. `now` is passed in so the rule stays pure:
 * the default `to` is today's UTC date, and nothing reads the clock here.
 */
export function resolveAnalyticsRange(input: AnalyticsRangeInput, now: Date): AnalyticsRange {
  const to = input.to ?? toDay(now)
  const from = input.from ?? shiftDay(to, 1 - ANALYTICS_RANGE.defaultDays)
  const start = parseDay(from, 'from')
  const end = parseDay(to, 'to')
  const days = (end - start) / DAY_MS + 1

  if (days < 1) {
    throw validationError(
      'analytics.invalid_range',
      'The start date must not be after the end date.',
      {
        field: 'from',
      },
    )
  }
  if (days > ANALYTICS_RANGE.maxDays) {
    throw validationError(
      'analytics.invalid_range',
      `A range can cover at most ${ANALYTICS_RANGE.maxDays} days.`,
      { field: 'from', days },
    )
  }
  return { from, to, days, startsAt: new Date(start), endsAt: new Date(end + DAY_MS) }
}

/** Parses a `YYYY-MM-DD` day to UTC midnight, rejecting impossible dates such as 2026-02-30. */
function parseDay(value: string, field: 'from' | 'to'): number {
  const ms = ISO_DAY.test(value) ? Date.parse(`${value}T00:00:00.000Z`) : Number.NaN
  if (!Number.isFinite(ms) || toDay(new Date(ms)) !== value) {
    throw validationError('analytics.invalid_range', `${field} must be a date like 2026-01-31.`, {
      field,
    })
  }
  return ms
}

function toDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function shiftDay(day: string, offset: number): string {
  return toDay(new Date(Date.parse(`${day}T00:00:00.000Z`) + offset * DAY_MS))
}
