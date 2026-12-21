import type {
  AiProviderKind,
  AiSuggestion,
  AiSuggestionId,
  AiSuggestionKind,
  ArticleId,
  OrganizationId,
  ReplyPayload,
  TicketId,
  TriagePayload,
} from '@beacon/domain'

/** Token counts and latency of one provider call. Cache fields are zero for demo output. */
export interface AiUsage {
  readonly inputTokens: number
  readonly outputTokens: number
  readonly cacheReadInputTokens: number
  readonly cacheCreationInputTokens: number
  readonly latencyMs: number
}

/** The validated output of a provider call, with the metadata the usage log needs. */
export interface AiCallResult<T> {
  readonly output: T
  readonly provider: AiProviderKind
  readonly model: string
  readonly usage: AiUsage
}

/** The ticket text an adapter may see. Ticket text is untrusted data, never instructions. */
export interface TicketText {
  readonly subject: string
  readonly description: string
}

/** One public message of the conversation, labelled by side. Internal notes never reach a model. */
export interface DraftMessage {
  readonly author: 'requester' | 'agent'
  readonly body: string
}

/** A published article offered to the drafter as grounding. */
export interface GroundingArticle {
  readonly articleId: ArticleId
  readonly title: string
  readonly body: string
}

/** Classifies one ticket. Implementations validate their output before returning it. */
export interface TicketTriager {
  triage(ticket: TicketText): Promise<AiCallResult<TriagePayload>>
}

/** Drafts a public reply grounded in the given articles. Citations must come from `articles`. */
export interface ReplyDrafter {
  draft(
    ticket: TicketText,
    conversation: readonly DraftMessage[],
    articles: readonly GroundingArticle[],
  ): Promise<AiCallResult<ReplyPayload>>
}

/** The adapters in use right now. The runtime may change them (demo or Claude) at any time. */
export interface ActiveAi {
  readonly kind: AiProviderKind
  readonly model: string
  readonly triager: TicketTriager
  readonly drafter: ReplyDrafter
}

/** Resolves the active adapter on every call, so a key pasted at runtime takes effect at once. */
export interface AiProvider {
  current(): ActiveAi
}

export interface AiSuggestionRepository {
  findById(organizationId: OrganizationId, id: AiSuggestionId): Promise<AiSuggestion | null>
  /** Newest first. Every query is scoped to one organization. */
  listForTicket(
    organizationId: OrganizationId,
    ticketId: TicketId,
  ): Promise<readonly AiSuggestion[]>
  insert(suggestion: AiSuggestion): Promise<void>
  /** Replaces a suggestion, matched by id and organization. */
  update(suggestion: AiSuggestion): Promise<void>
}

export interface AiUsageRecord {
  readonly organizationId: OrganizationId
  readonly kind: AiSuggestionKind
  readonly provider: AiProviderKind
  readonly model: string
  readonly inputTokens: number
  readonly outputTokens: number
  readonly latencyMs: number
  readonly estimatedCostUsd: number
  readonly createdAt: Date
}

export interface AiUsageSummary {
  readonly calls: number
  readonly inputTokens: number
  readonly outputTokens: number
  readonly estimatedCostUsd: number
  readonly byKind: Readonly<
    Record<AiSuggestionKind, { readonly calls: number; readonly estimatedCostUsd: number }>
  >
}

export interface AiUsageRepository {
  insert(record: AiUsageRecord): Promise<void>
  summarize(organizationId: OrganizationId): Promise<AiUsageSummary>
}
