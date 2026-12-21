/**
 * Public list prices in USD per one million tokens. The usage log estimates cost from
 * these; it is not a billing record.
 */
export const AI_PRICE_USD_PER_MILLION_TOKENS = { input: 4, output: 20 } as const

export interface TokenCounts {
  readonly inputTokens: number
  readonly outputTokens: number
}

/**
 * Estimated cost of one call, rounded to micro-dollars. Cache reads and writes are
 * counted as input tokens, which overstates cached calls slightly; the estimate errs high.
 */
export function estimateCostUsd({ inputTokens, outputTokens }: TokenCounts): number {
  const dollars =
    (inputTokens * AI_PRICE_USD_PER_MILLION_TOKENS.input +
      outputTokens * AI_PRICE_USD_PER_MILLION_TOKENS.output) /
    1_000_000
  return Math.round(dollars * 1_000_000) / 1_000_000
}
