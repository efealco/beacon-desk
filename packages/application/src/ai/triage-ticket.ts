import {
  asAiSuggestionId,
  assertCan,
  canReadTicket,
  createFailedSuggestion,
  createTriageSuggestion,
  notFound,
  type Actor,
  type AiSuggestion,
  type OrganizationId,
  type Ticket,
  type TicketId,
  type UserId,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { callProvider } from './provider-call'
import { recordUsage } from './record-usage'

/** Classifies a ticket and stores the result as a pending triage suggestion. */
export class TriageTicket {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, ticketId: TicketId): Promise<AiSuggestion> {
    assertCan(actor, 'ai:use')
    const ticket = await this.load(actor.organizationId, ticketId)
    if (!canReadTicket(actor, ticket)) throw notFound('ticket', ticketId)
    return this.triage(ticket, actor.userId)
  }

  /**
   * System path for the `ticket.created` trigger. There is no caller to authorize: the
   * organization comes from the event, and the ticket is read inside it.
   */
  async runForTicket(organizationId: OrganizationId, ticketId: TicketId): Promise<AiSuggestion> {
    return this.triage(await this.load(organizationId, ticketId), null)
  }

  private async load(organizationId: OrganizationId, ticketId: TicketId): Promise<Ticket> {
    const ticket = await this.deps.uow.run((repos) =>
      repos.tickets.findById(organizationId, ticketId),
    )
    if (!ticket) throw notFound('ticket', ticketId)
    return ticket
  }

  private async triage(ticket: Ticket, actorId: UserId | null): Promise<AiSuggestion> {
    const ai = this.deps.ai.current()
    const outcome = await callProvider(() =>
      ai.triager.triage({ subject: ticket.subject, description: ticket.description }),
    )
    const now = this.deps.clock.now()
    const base = {
      id: asAiSuggestionId(this.deps.ids.next()),
      organizationId: ticket.organizationId,
      ticketId: ticket.id,
      provider: ai.kind,
    }

    const suggestion = await this.deps.uow.run(async (repos) => {
      let next: AiSuggestion
      if (outcome.ok) {
        next = createTriageSuggestion({ ...base, payload: outcome.result.output }, now)
        await recordUsage(repos, {
          organizationId: ticket.organizationId,
          kind: 'triage',
          provider: ai.kind,
          model: ai.model,
          usage: outcome.result.usage,
          createdAt: now,
        })
      } else {
        const { code, message, usage } = outcome.failure
        next = createFailedSuggestion(
          { ...base, kind: 'triage', payload: { error: code, message } },
          now,
        )
        if (usage)
          await recordUsage(repos, {
            organizationId: ticket.organizationId,
            kind: 'triage',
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
      actorId,
      suggestionId: suggestion.id,
      ticketId: ticket.id,
      kind: suggestion.kind,
      occurredAt: now,
    })
    return suggestion
  }
}
