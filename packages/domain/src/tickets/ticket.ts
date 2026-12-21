import { requireText } from '../shared/text'
import type { OrganizationId, TicketId, UserId } from '../shared/ids'

export const TICKET_STATUSES = ['new', 'open', 'pending', 'resolved', 'closed'] as const
export type TicketStatus = (typeof TICKET_STATUSES)[number]

export const TICKET_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const
export type TicketPriority = (typeof TICKET_PRIORITIES)[number]

export const TICKET_SUBJECT = { min: 3, max: 200 } as const
export const TICKET_DESCRIPTION = { min: 1, max: 10_000 } as const

/**
 * A support request. Entities are immutable values: every change returns a new
 * `Ticket`, which keeps domain logic pure and trivially testable.
 */
export interface Ticket {
  readonly id: TicketId
  readonly organizationId: OrganizationId
  readonly subject: string
  readonly description: string
  readonly status: TicketStatus
  readonly priority: TicketPriority
  readonly requesterId: UserId
  readonly assigneeId: UserId | null
  /** When staff first replied publicly. Drives the first-response SLA metric. */
  readonly firstResponseAt: Date | null
  /** Set while the ticket is `resolved`; cleared when it is reopened. */
  readonly resolvedAt: Date | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface OpenTicketInput {
  readonly id: TicketId
  readonly organizationId: OrganizationId
  readonly requesterId: UserId
  readonly subject: string
  readonly description: string
  readonly priority?: TicketPriority
}

/** Factory: the only way to create a valid new ticket. */
export function openTicket(input: OpenTicketInput, now: Date): Ticket {
  return {
    id: input.id,
    organizationId: input.organizationId,
    subject: requireText(input.subject, {
      field: 'subject',
      code: 'ticket.invalid_subject',
      ...TICKET_SUBJECT,
    }),
    description: requireText(input.description, {
      field: 'description',
      code: 'ticket.invalid_description',
      ...TICKET_DESCRIPTION,
    }),
    status: 'new',
    priority: input.priority ?? 'normal',
    requesterId: input.requesterId,
    assigneeId: null,
    firstResponseAt: null,
    resolvedAt: null,
    createdAt: now,
    updatedAt: now,
  }
}
