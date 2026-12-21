import { unavailable, validationError, type AppError } from '@beacon/domain'
import { isAiError } from './ai-error'
import type { AiCallResult, AiUsage } from './ports'

/** Failures that still produced a response: recorded as failed suggestions, with their usage. */
export interface RecordedFailure {
  readonly code: string
  readonly message: string
  readonly usage: AiUsage | undefined
}

export type ProviderOutcome<T> =
  | { readonly ok: true; readonly result: AiCallResult<T> }
  | { readonly ok: false; readonly failure: RecordedFailure }

const RECORDED = ['refused', 'max_tokens', 'invalid_output'] as const

/**
 * Runs one provider call and sorts its failures. Output-level failures become a recorded
 * outcome, so the human sees why nothing was suggested. Credential, quota and connection
 * failures become AppErrors, because retrying or fixing the setup is the remedy.
 */
export async function callProvider<T>(
  call: () => Promise<AiCallResult<T>>,
): Promise<ProviderOutcome<T>> {
  try {
    return { ok: true, result: await call() }
  } catch (error) {
    if (!isAiError(error)) throw error
    if ((RECORDED as readonly string[]).includes(error.failure)) {
      return {
        ok: false,
        failure: { code: `ai.${error.failure}`, message: error.message, usage: error.usage },
      }
    }
    throw providerFailure(error.failure)
  }
}

function providerFailure(kind: string): AppError {
  if (kind === 'auth') {
    return validationError('ai.auth_failed', 'The AI provider rejected the API key.')
  }
  if (kind === 'rate_limited') {
    return unavailable(
      'ai.rate_limited',
      'The AI provider is rate limiting requests. Try again shortly.',
    )
  }
  return unavailable('ai.unavailable', 'The AI provider is unavailable right now.')
}
