import type { AiSuggestion } from '@beacon/domain'
import type { AiStatus, AiUsageSummary } from '@beacon/application'

/** Each payload is copied field by field, so the wire shape is explicit and never leaks extras. */
const presentPayload = (payload: AiSuggestion['payload']) => {
  if ('citations' in payload) {
    return {
      body: payload.body,
      citations: payload.citations.map((citation) => ({
        articleId: citation.articleId,
        title: citation.title,
      })),
    }
  }
  if ('category' in payload) {
    return {
      category: payload.category,
      suggestedPriority: payload.suggestedPriority,
      sentiment: payload.sentiment,
      summary: payload.summary,
    }
  }
  return { error: payload.error, message: payload.message }
}

/** Domain -> wire format for AI suggestions. Dates leave as ISO strings. */
export const presentSuggestion = (suggestion: AiSuggestion) => ({
  id: suggestion.id,
  ticketId: suggestion.ticketId,
  kind: suggestion.kind,
  status: suggestion.status,
  provider: suggestion.provider,
  payload: presentPayload(suggestion.payload),
  createdAt: suggestion.createdAt.toISOString(),
  decidedAt: suggestion.decidedAt?.toISOString() ?? null,
  decidedBy: suggestion.decidedBy,
})

export const presentUsage = (usage: AiUsageSummary) => ({ ...usage, byKind: { ...usage.byKind } })

export const presentStatus = (status: AiStatus) => ({ ...status })
