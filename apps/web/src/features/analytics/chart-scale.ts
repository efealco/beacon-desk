/**
 * The smallest "round" value (1, 2 or 5 times a power of ten) at or above `value`, so bar
 * charts get a tidy axis top. Zero or less maps to 1, so the scale never divides by zero.
 */
export function niceCeiling(value: number): number {
  if (!Number.isFinite(value) || value <= 1) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  for (const step of [1, 2, 5, 10]) {
    if (step * power >= value) return step * power
  }
  return 10 * power
}
