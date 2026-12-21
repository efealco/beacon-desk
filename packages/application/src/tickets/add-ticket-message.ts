import {
  asTicketMessageId,
  assertCanPostMessage,
  canReadTicket,
  isStaff,
  notFound,
  recordRequesterReply,
  recordStaffReply,
  writeMessage,
  type Actor,
  type Ticket,
  type TicketId,
  type TicketMessage,
  type TicketMessageVisibility,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export interface AddTicketMessageInput {
  readonly ticketId: TicketId
  readonly body: string
  /** Defaults to `public`. Internal notes are staff-only. */
  readonly visibility?: TicketMessageVisibility
}

/** Adds a public reply or an internal note. Public replies also update the ticket's lifecycle. */
export class AddTicketMessage {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: AddTicketMessageInput): Promise<TicketMessage> {
    const visibility = input.visibility ?? 'public'
    assertCanPostMessage(actor, visibility)

    const now = this.deps.clock.now()
    const message = await this.deps.uow.run(async (repos) => {
      const ticket = await repos.tickets.findById(actor.organizationId, input.ticketId)
      if (!ticket || !canReadTicket(actor, ticket)) throw notFound('ticket', input.ticketId)

      const message = writeMessage(
        {
          id: asTicketMessageId(this.deps.ids.next()),
          organizationId: actor.organizationId,
          ticketId: ticket.id,
          authorId: actor.userId,
          visibility,
          body: input.body,
        },
        now,
      )
      const next = visibility === 'public' ? applyReply(ticket, actor, now) : ticket
      if (next !== ticket) await repos.tickets.update(next)
      await repos.ticketMessages.insert(message)
      return message
    })

    this.deps.events.publish({
      type: 'ticket.message_added',
      organizationId: message.organizationId,
      actorId: actor.userId,
      ticketId: message.ticketId,
      occurredAt: now,
      messageId: message.id,
      visibility: message.visibility,
    })
    return message
  }
}

function applyReply(ticket: Ticket, actor: Actor, now: Date): Ticket {
  return isStaff(actor.role) ? recordStaffReply(ticket, now) : recordRequesterReply(ticket, now)
}
