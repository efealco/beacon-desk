import {
  asAiSuggestionId,
  assertCan,
  canReadTicket,
  createFailedSuggestion,
  createReplySuggestion,
  keepGroundedCitations,
  notFound,
  type Actor,
  type AiSuggestion,
  type ReplyPayload,
  type Ticket,
  type TicketId,
  type TicketMessage,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { SearchPublishedArticles } from '../knowledge/search-published-articles'
import { callProvider, type ProviderOutcome } from './provider-call'
import { recordUsage } from './record-usage'
import type { DraftMessage, GroundingArticle } from './ports'

/** How many published articles ground a draft. */
export const GROUNDING_ARTICLE_LIMIT = 5
const QUERY_MAX_WORDS = 20
const QUERY_WORD = /[\p{L}\p{N}]{3,}/gu

/** Drafts a public reply for a staff member, grounded in published knowledge-base articles. */
export class DraftReply {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, ticketId: TicketId): Promise<AiSuggestion> {
    assertCan(actor, 'ai:use')
    const { ticket, messages } = await this.deps.uow.run(async (repos) => {
      const ticket = await repos.tickets.findById(actor.organizationId, ticketId)
      if (!ticket || !canReadTicket(actor, ticket)) throw notFound('ticket', ticketId)
      // Internal notes stay with staff: a draft is written for the customer to read.
      const messages = await repos.ticketMessages.listForTicket(actor.organizationId, ticketId, {
        includeInternal: false,
      })
      return { ticket, messages }
    })

    const grounding = await this.ground(ticket)
    const ai = this.deps.ai.current()
    const outcome = await callProvider(() =>
      ai.drafter.draft(
        { subject: ticket.subject, description: ticket.description },
        toDraftMessages(ticket, messages),
        grounding,
      ),
    )
    // Citations may only name articles the model was shown; anything else is dropped.
    const checked: ProviderOutcome<ReplyPayload> = outcome.ok
      ? {
          ok: true,
          result: {
            ...outcome.result,
            output: {
              body: outcome.result.output.body,
              citations: keepGroundedCitations(outcome.result.output.citations, grounding),
            },
          },
        }
      : outcome

    const now = this.deps.clock.now()
    const base = {
      id: asAiSuggestionId(this.deps.ids.next()),
      organizationId: ticket.organizationId,
      ticketId: ticket.id,
      provider: ai.kind,
    }
    const suggestion = await this.deps.uow.run(async (repos) => {
      let next: AiSuggestion
      if (checked.ok) {
        next = createReplySuggestion({ ...base, payload: checked.result.output }, now)
        await recordUsage(repos, {
          organizationId: ticket.organizationId,
          kind: 'reply',
          provider: ai.kind,
          model: ai.model,
          usage: checked.result.usage,
          createdAt: now,
        })
      } else {
        const { code, message, usage } = checked.failure
        next = createFailedSuggestion(
          { ...base, kind: 'reply', payload: { error: code, message } },
          now,
        )
        if (usage)
          await recordUsage(repos, {
            organizationId: ticket.organizationId,
            kind: 'reply',
            provider: ai.kind,
            model: ai.model,
            usage,
            createdAt: now,
          })
      }
      await repos.aiSuggestions.insert(next)
      return next
    })

    this.deps.events.publish({
      type: 'ai.suggestion_created',
      organizationId: ticket.organizationId,
      actorId: actor.userId,
      suggestionId: suggestion.id,
      ticketId: ticket.id,
      kind: 'reply',
      occurredAt: now,
    })
    return suggestion
  }

  /** Published articles that match the ticket text. Drafts and other organizations never appear. */
  private async ground(ticket: Ticket): Promise<GroundingArticle[]> {
    const hits = await new SearchPublishedArticles(this.deps).searchPublished(
      ticket.organizationId,
      groundingQuery(ticket),
      GROUNDING_ARTICLE_LIMIT,
    )
    return hits.map((hit) => ({
      articleId: hit.article.id,
      title: hit.article.title,
      body: hit.article.body,
    }))
  }
}

/**
 * Full-text search needs AND between words, so a conversational sentence matches nothing.
 * The query is the distinct significant words of the ticket joined with OR; ranking then
 * puts the articles that match the most words first.
 */
export function groundingQuery(ticket: Pick<Ticket, 'subject' | 'description'>): string {
  const words = new Set(
    `${ticket.subject} ${ticket.description}`.toLowerCase().match(QUERY_WORD) ?? [],
  )
  return [...words].slice(0, QUERY_MAX_WORDS).join(' or ')
}

function toDraftMessages(ticket: Ticket, messages: readonly TicketMessage[]): DraftMessage[] {
  return messages.map((message) => ({
    author: message.authorId === ticket.requesterId ? 'requester' : 'agent',
    body: message.body,
  }))
}
