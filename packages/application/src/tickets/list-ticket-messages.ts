import {
  canReadMessage,
  canReadTicket,
  can,
  notFound,
  type Actor,
  type TicketId,
  type TicketMessage,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

/** Conversation of one ticket, oldest first. Requesters never receive internal notes. */
export class ListTicketMessages {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, ticketId: TicketId): Promise<readonly TicketMessage[]> {
    const includeInternal = can(actor, 'ticket:internal-note')
    return this.deps.uow.run(async (repos) => {
      const ticket = await repos.tickets.findById(actor.organizationId, ticketId)
      if (!ticket || !canReadTicket(actor, ticket)) throw notFound('ticket', ticketId)

      const messages = await repos.ticketMessages.listForTicket(actor.organizationId, ticketId, {
        includeInternal,
      })
      return messages.filter((message) => canReadMessage(actor, message))
    })
  }
}
