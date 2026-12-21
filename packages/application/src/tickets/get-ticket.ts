import { canReadTicket, notFound, type Actor, type TicketId } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { loadPolicyTable } from '../sla/policy-table'
import { withSla, type TicketWithSla } from '../sla/ticket-with-sla'

export class GetTicket {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, id: TicketId): Promise<TicketWithSla> {
    const now = this.deps.clock.now()
    return this.deps.uow.run(async (repos) => {
      const ticket = await repos.tickets.findById(actor.organizationId, id)
      // "Not found" rather than "forbidden": never reveal that someone else's ticket exists.
      if (!ticket || !canReadTicket(actor, ticket)) throw notFound('ticket', id)
      const policies = await loadPolicyTable(repos.sla, actor.organizationId, now)
      return withSla(ticket, policies, now)
    })
  }
}
