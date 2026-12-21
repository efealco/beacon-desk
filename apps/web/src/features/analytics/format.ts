const count = new Intl.NumberFormat('en')
const usd = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** A count with thousands separators. */
export const formatCount = (value: number): string => count.format(value)

/** Estimated spend in US dollars. */
export const formatUsd = (value: number): string => usd.format(value)

/** A 0 to 1 share as a whole percentage, or a dash when there is nothing to divide by. */
export function formatRate(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`
}

/** Minutes as a short duration: "45 min", "3 h 20 min", "2 d 4 h". A dash when there is no data. */
export function formatMinutes(minutes: number | null): string {
  if (minutes === null) return '—'
  const whole = Math.round(minutes)
  if (whole < 60) return `${whole} min`
  if (whole < 24 * 60) {
    const hours = Math.floor(whole / 60)
    const rest = whole % 60
    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
  }
  const days = Math.floor(whole / (24 * 60))
  const hours = Math.floor((whole % (24 * 60)) / 60)
  return hours === 0 ? `${days} d` : `${days} d ${hours} h`
}
