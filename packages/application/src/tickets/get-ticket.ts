import { canReadTicket, notFound, type Actor, type Ticket, type TicketId } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export class GetTicket {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, id: TicketId): Promise<Ticket> {
    const ticket = await this.deps.uow.run((repos) =>
      repos.tickets.findById(actor.organizationId, id),
    )
    // "Not found" rather than "forbidden": never reveal that someone else's ticket exists.
    if (!ticket || !canReadTicket(actor, ticket)) throw notFound('ticket', id)
    return ticket
  }
}
