import {
  asTicketId,
  assertCan,
  openTicket,
  type Actor,
  type Ticket,
  type TicketPriority,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export interface CreateTicketInput {
  readonly subject: string
  readonly description: string
  readonly priority?: TicketPriority
}

export class CreateTicket {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: CreateTicketInput): Promise<Ticket> {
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

    await this.deps.uow.run((repos) => repos.tickets.insert(ticket))

    this.deps.events.publish({
      type: 'ticket.created',
      organizationId: ticket.organizationId,
      ticketId: ticket.id,
      occurredAt: ticket.createdAt,
    })
    return ticket
  }
}
