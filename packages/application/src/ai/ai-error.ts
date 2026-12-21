import type { AiUsage } from './ports'

/**
 * Why a provider call did not produce usable output. Adapters throw these instead of raw
 * SDK errors. Refusals, truncation and invalid output still produce a response, so they
 * can be recorded as failed suggestions; the other kinds are reported to the caller.
 */
export type AiFailureKind =
  'auth' | 'rate_limited' | 'unavailable' | 'refused' | 'max_tokens' | 'invalid_output'

export class AiError extends Error {
  override readonly name = 'AiError'
  constructor(
    readonly failure: AiFailureKind,
    message: string,
    /** Set when the provider responded, so the cost of the call can still be logged. */
    readonly usage?: AiUsage,
  ) {
    super(message)
  }
}

export const isAiError = (error: unknown): error is AiError => error instanceof AiError
