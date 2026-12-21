import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import type { z } from 'zod'
import { AiError, type AiUsage } from '@beacon/application'
import { CLAUDE_MODEL } from '../models'

/** Enables the server-side refusal fallback. Supported by SDK 1.23 types (see package.json). */
const FALLBACK_BETA = 'server-side-fallback-2026-07-01' as const

export interface ParseRequest<Schema extends z.ZodType> {
  readonly maxTokens: number
  readonly effort: 'low' | 'medium'
  readonly system: string
  readonly user: string
  readonly schema: Schema
}

/** What an adapter needs back from one model call. The SDK is hidden behind this shape. */
export interface ParseResponse {
  readonly parsed: unknown
  readonly stopReason: string | null
  /** From `stop_details.category` on a refusal, e.g. `cyber`. Safe to log; never contains input text. */
  readonly refusalCategory?: string | null
  readonly usage: {
    readonly input_tokens: number
    readonly output_tokens: number
    readonly cache_read_input_tokens?: number | null
    readonly cache_creation_input_tokens?: number | null
  }
}

/** Sends one structured request. Tests pass a fake; production uses `anthropicParser`. */
export type ClaudeParser = <Schema extends z.ZodType>(
  request: ParseRequest<Schema>,
) => Promise<ParseResponse>

/**
 * The SDK call. Thinking is on by default for this model and must not be configured here.
 * Refusals fall back to the server-side default model when the beta is enabled.
 */
export function anthropicParser(client: Anthropic): ClaudeParser {
  return async (request) => {
    const response = await client.beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: request.maxTokens,
      system: request.system,
      messages: [{ role: 'user', content: request.user }],
      output_config: { format: zodOutputFormat(request.schema), effort: request.effort },
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
    })
    return {
      parsed: response.parsed_output,
      stopReason: response.stop_reason,
      refusalCategory: response.stop_details?.category ?? null,
      usage: response.usage,
    }
  }
}

/** Calls the parser and converts every failure to an AiError. Raw SDK errors never escape. */
export async function parseWithClaude<Schema extends z.ZodType>(
  parser: ClaudeParser,
  request: ParseRequest<Schema>,
): Promise<{ readonly output: z.infer<Schema>; readonly usage: AiUsage }> {
  const started = performance.now()
  let response: ParseResponse
  try {
    response = await parser(request)
  } catch (error) {
    throw toAiError(error)
  }
  const usage = toUsage(response, performance.now() - started)

  if (response.stopReason === 'refusal')
    throw new AiError('refused', 'The model declined this request.', usage)
  if (response.stopReason === 'max_tokens')
    throw new AiError('max_tokens', 'The model output was cut off.', usage)
  const checked = request.schema.safeParse(response.parsed)
  if (!checked.success)
    throw new AiError('invalid_output', 'The model output did not match the schema.', usage)
  return { output: checked.data, usage }
}

function toUsage(response: ParseResponse, latencyMs: number): AiUsage {
  const { usage } = response
  return {
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens,
    cacheReadInputTokens: usage.cache_read_input_tokens ?? 0,
    cacheCreationInputTokens: usage.cache_creation_input_tokens ?? 0,
    latencyMs: Math.round(latencyMs),
  }
}

/** Most specific SDK error class first. Anything else is reported as unavailable, never raw. */
export function toAiError(error: unknown): AiError {
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return new AiError('auth', 'The AI provider rejected the API key.')
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new AiError('rate_limited', 'The AI provider is rate limiting requests.')
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new AiError('unavailable', 'The AI provider could not be reached.')
  }
  if (error instanceof Anthropic.APIError) {
    return new AiError('unavailable', `The AI provider returned status ${String(error.status)}.`)
  }
  return new AiError('unavailable', 'The AI provider failed unexpectedly.')
}
