import { conflict, validationError } from '../shared/errors'
import type { ArticleId, AiSuggestionId, OrganizationId, TicketId, UserId } from '../shared/ids'
import type { TicketPriority } from '../tickets/ticket'

/**
 * AI output is a suggestion a human approves (ADR 0006). A suggestion never changes
 * domain state on its own; accepting it runs the normal use case.
 */
export const AI_SUGGESTION_KINDS = ['triage', 'reply'] as const
export type AiSuggestionKind = (typeof AI_SUGGESTION_KINDS)[number]

/** `failed` records output that could not be used (for example, it did not match the schema). */
export const AI_SUGGESTION_STATUSES = ['pending', 'accepted', 'rejected', 'failed'] as const
export type AiSuggestionStatus = (typeof AI_SUGGESTION_STATUSES)[number]

export const AI_PROVIDERS = ['claude', 'demo'] as const
export type AiProviderKind = (typeof AI_PROVIDERS)[number]

export const TICKET_CATEGORIES = [
  'billing',
  'technical',
  'account',
  'how_to',
  'feature_request',
  'other',
] as const
export type TicketCategory = (typeof TICKET_CATEGORIES)[number]

export const TICKET_SENTIMENTS = ['positive', 'neutral', 'negative'] as const
export type TicketSentiment = (typeof TICKET_SENTIMENTS)[number]

export interface TriagePayload {
  readonly category: TicketCategory
  readonly suggestedPriority: TicketPriority
  readonly sentiment: TicketSentiment
  readonly summary: string
}

export interface ReplyCitation {
  readonly articleId: ArticleId
  readonly title: string
}

export interface ReplyPayload {
  readonly body: string
  readonly citations: readonly ReplyCitation[]
}

export interface FailedPayload {
  /** Stable machine-readable code, e.g. `ai.invalid_output`. */
  readonly error: string
  readonly message: string
}

interface SuggestionBase {
  readonly id: AiSuggestionId
  readonly organizationId: OrganizationId
  readonly ticketId: TicketId
  readonly provider: AiProviderKind
  readonly createdAt: Date
  readonly decidedAt: Date | null
  readonly decidedBy: UserId | null
}

export interface DecidableSuggestion<
  Kind extends AiSuggestionKind,
  Payload,
> extends SuggestionBase {
  readonly kind: Kind
  readonly status: Exclude<AiSuggestionStatus, 'failed'>
  readonly payload: Payload
}

export type TriageSuggestion = DecidableSuggestion<'triage', TriagePayload>
export type ReplySuggestion = DecidableSuggestion<'reply', ReplyPayload>

/** Output that could not be used. It is listed for transparency but can never be accepted. */
export interface FailedSuggestion extends SuggestionBase {
  readonly kind: AiSuggestionKind
  readonly status: 'failed'
  readonly payload: FailedPayload
}

export type AiSuggestion = TriageSuggestion | ReplySuggestion | FailedSuggestion

export type SuggestionDecision = 'accepted' | 'rejected'

export interface NewSuggestionInput {
  readonly id: AiSuggestionId
  readonly organizationId: OrganizationId
  readonly ticketId: TicketId
  readonly provider: AiProviderKind
}

/** Factory for a new pending triage suggestion. */
export function createTriageSuggestion(
  input: NewSuggestionInput & { readonly payload: TriagePayload },
  now: Date,
): TriageSuggestion {
  return { ...pendingBase(input, now), kind: 'triage', payload: input.payload }
}

/** Factory for a new pending reply draft. */
export function createReplySuggestion(
  input: NewSuggestionInput & { readonly payload: ReplyPayload },
  now: Date,
): ReplySuggestion {
  return { ...pendingBase(input, now), kind: 'reply', payload: input.payload }
}

const pendingBase = (input: NewSuggestionInput, now: Date) => ({
  id: input.id,
  organizationId: input.organizationId,
  ticketId: input.ticketId,
  provider: input.provider,
  status: 'pending' as const,
  createdAt: now,
  decidedAt: null,
  decidedBy: null,
})

/** Factory for output that was received but could not be used. */
export function createFailedSuggestion(
  input: NewSuggestionInput & { readonly kind: AiSuggestionKind; readonly payload: FailedPayload },
  now: Date,
): FailedSuggestion {
  return {
    id: input.id,
    organizationId: input.organizationId,
    ticketId: input.ticketId,
    provider: input.provider,
    kind: input.kind,
    status: 'failed',
    payload: input.payload,
    createdAt: now,
    decidedAt: null,
    decidedBy: null,
  }
}

/**
 * Records a human decision. Only pending suggestions can be decided, and each one
 * exactly once, so the acceptance rate in analytics stays meaningful.
 */
export function decideSuggestion<S extends AiSuggestion>(
  suggestion: S,
  decision: SuggestionDecision,
  decidedBy: UserId,
  now: Date,
): S {
  if (suggestion.status === 'failed') {
    throw validationError(
      'ai.suggestion_not_actionable',
      'This suggestion could not be generated and cannot be accepted or rejected.',
      { suggestionId: suggestion.id },
    )
  }
  if (suggestion.status !== 'pending') {
    throw conflict(
      'ai.suggestion_already_decided',
      `This suggestion was already ${suggestion.status}.`,
    )
  }
  return { ...suggestion, status: decision, decidedAt: now, decidedBy }
}
