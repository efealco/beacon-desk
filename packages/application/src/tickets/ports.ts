import type { OrganizationId, Ticket, TicketId, TicketStatus, UserId } from '@beacon/domain'
import type { CursorPosition, Page } from '../shared/pagination'

export interface TicketQuery {
  readonly organizationId: OrganizationId
  readonly requesterId?: UserId
  readonly assigneeId?: UserId
  readonly status?: TicketStatus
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
