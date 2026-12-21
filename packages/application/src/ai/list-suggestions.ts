import {
  assertCan,
  canReadTicket,
  notFound,
  type Actor,
  type AiSuggestion,
  type TicketId,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

/** Every suggestion for one ticket, newest first, including failed ones. Staff only. */
export class ListSuggestions {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, ticketId: TicketId): Promise<readonly AiSuggestion[]> {
    assertCan(actor, 'ai:use')
    return this.deps.uow.run(async (repos) => {
      const ticket = await repos.tickets.findById(actor.organizationId, ticketId)
      if (!ticket || !canReadTicket(actor, ticket)) throw notFound('ticket', ticketId)
      return repos.aiSuggestions.listForTicket(actor.organizationId, ticketId)
    })
  }
}
