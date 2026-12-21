/** Reporting windows offered by the dashboard, in days. Kept free of React for testing. */
export const RANGE_OPTIONS = [7, 30, 90] as const
export type RangeDays = (typeof RANGE_OPTIONS)[number]

export const DEFAULT_RANGE_DAYS: RangeDays = 30

/** Reads `?range=` from the URL; anything unknown falls back to the default window. */
export function parseRangeDays(value: unknown): RangeDays {
  const days = Number(value)
  return (RANGE_OPTIONS as readonly number[]).includes(days)
    ? (days as RangeDays)
    : DEFAULT_RANGE_DAYS
}

/** The window ending today in UTC, matching the server's day boundaries. */
export function windowFor(days: RangeDays, today: Date): { from: string; to: string } {
  const to = today.toISOString().slice(0, 10)
  const start = Date.parse(`${to}T00:00:00.000Z`) - (days - 1) * 86_400_000
  return { from: new Date(start).toISOString().slice(0, 10), to }
}
