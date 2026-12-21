import {
  estimateCostUsd,
  type AiSuggestionKind,
  type AiProviderKind,
  type OrganizationId,
} from '@beacon/domain'
import type { Repositories } from '../ports/unit-of-work'
import type { AiUsage } from './ports'

interface UsageInput {
  readonly organizationId: OrganizationId
  readonly kind: AiSuggestionKind
  readonly provider: AiProviderKind
  readonly model: string
  readonly usage: AiUsage
  readonly createdAt: Date
}

/**
 * Writes one `ai_usage` row. Cache reads and writes are folded into input tokens, so the
 * stored counts and the cost estimate agree (see `estimateCostUsd`).
 */
export async function recordUsage(repos: Repositories, input: UsageInput): Promise<void> {
  const { usage } = input
  const inputTokens =
    usage.inputTokens + usage.cacheCreationInputTokens + usage.cacheReadInputTokens
  await repos.aiUsage.insert({
    organizationId: input.organizationId,
    kind: input.kind,
    provider: input.provider,
    model: input.model,
    inputTokens,
    outputTokens: usage.outputTokens,
    latencyMs: usage.latencyMs,
    estimatedCostUsd: estimateCostUsd({ inputTokens, outputTokens: usage.outputTokens }),
    createdAt: input.createdAt,
  })
}
