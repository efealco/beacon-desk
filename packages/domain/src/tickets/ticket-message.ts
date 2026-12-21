import { requireText } from '../shared/text'
import type { OrganizationId, TicketId, TicketMessageId, UserId } from '../shared/ids'

/** `public` is visible to the requester; `internal` notes are staff-only. */
export const TICKET_MESSAGE_VISIBILITIES = ['public', 'internal'] as const
export type TicketMessageVisibility = (typeof TICKET_MESSAGE_VISIBILITIES)[number]

export const TICKET_MESSAGE_BODY = { min: 1, max: 10_000 } as const

/** One entry in a ticket's conversation. Immutable once written. */
export interface TicketMessage {
  readonly id: TicketMessageId
  readonly organizationId: OrganizationId
  readonly ticketId: TicketId
  readonly authorId: UserId
  readonly visibility: TicketMessageVisibility
  readonly body: string
  readonly createdAt: Date
}

export interface WriteMessageInput {
  readonly id: TicketMessageId
  readonly organizationId: OrganizationId
  readonly ticketId: TicketId
  readonly authorId: UserId
  readonly visibility: TicketMessageVisibility
  readonly body: string
}

/** Factory: the only way to create a valid ticket message. */
export function writeMessage(input: WriteMessageInput, now: Date): TicketMessage {
  return {
    id: input.id,
    organizationId: input.organizationId,
    ticketId: input.ticketId,
    authorId: input.authorId,
    visibility: input.visibility,
    body: requireText(input.body, {
      field: 'body',
      code: 'ticket.invalid_message',
      ...TICKET_MESSAGE_BODY,
    }),
    createdAt: now,
  }
}
