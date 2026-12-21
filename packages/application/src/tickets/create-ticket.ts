import { asTicketId, assertCan, openTicket, type Actor, type TicketPriority } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { loadPolicyTable } from '../sla/policy-table'
import { withSla, type TicketWithSla } from '../sla/ticket-with-sla'

export interface CreateTicketInput {
  readonly subject: string
  readonly description: string
  readonly priority?: TicketPriority
}

export class CreateTicket {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: CreateTicketInput): Promise<TicketWithSla> {
    assertCan(actor, 'ticket:create')
    // Requesters cannot choose a priority; triage (human or AI) sets it.
    const priority = actor.role === 'requester' ? undefined : input.priority

    const ticket = openTicket(
      {
        id: asTicketId(this.deps.ids.next()),
        organizationId: actor.organizationId,
        requesterId: actor.userId,
        subject: input.subject,
        description: input.description,
        ...(priority ? { priority } : {}),
      },
      this.deps.clock.now(),
    )

    const view = await this.deps.uow.run(async (repos) => {
      await repos.tickets.insert(ticket)
      const policies = await loadPolicyTable(repos.sla, ticket.organizationId, ticket.createdAt)
      return withSla(ticket, policies, ticket.createdAt)
    })

    this.deps.events.publish({
      type: 'ticket.created',
      organizationId: ticket.organizationId,
      actorId: actor.userId,
      ticketId: ticket.id,
      occurredAt: ticket.createdAt,
    })
    return view
  }
}
