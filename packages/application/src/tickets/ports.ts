import type {
  OrganizationId,
  Ticket,
  TicketId,
  TicketMessage,
  TicketPriority,
  TicketStatus,
  UserId,
} from '@beacon/domain'
import type { CursorPosition, Page } from '../shared/pagination'

export interface TicketQuery {
  readonly organizationId: OrganizationId
  readonly requesterId?: UserId
  readonly assigneeId?: UserId
  /** Matches tickets with no assignee. Mutually exclusive with `assigneeId`. */
  readonly unassigned?: boolean
  readonly status?: TicketStatus
  readonly priority?: TicketPriority
  /** Case-insensitive substring match on subject or description. */
  readonly search?: string
  readonly after?: CursorPosition
  readonly limit: number
}

export interface TicketRepository {
  findById(organizationId: OrganizationId, id: TicketId): Promise<Ticket | null>
  /** Newest first. Every query is scoped to one organization. */
  list(query: TicketQuery): Promise<Page<Ticket>>
  insert(ticket: Ticket): Promise<void>
  update(ticket: Ticket): Promise<void>
}

export interface TicketMessageRepository {
  insert(message: TicketMessage): Promise<void>
  /** Oldest first. Internal notes are included only when `includeInternal` is true. */
  listForTicket(
    organizationId: OrganizationId,
    ticketId: TicketId,
    options: { readonly includeInternal: boolean },
  ): Promise<readonly TicketMessage[]>
}
