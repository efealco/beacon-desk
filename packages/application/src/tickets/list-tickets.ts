import {
  assertCan,
  can,
  type Actor,
  type Ticket,
  type TicketStatus,
  type UserId,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { clampPageSize, decodeCursor, type Page } from '../shared/pagination'

export interface ListTicketsInput {
  readonly status?: TicketStatus
  readonly assigneeId?: UserId
  readonly cursor?: string
  readonly limit?: number
}

export class ListTickets {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: ListTicketsInput = {}): Promise<Page<Ticket>> {
    assertCan(actor, 'ticket:read')
    const seesAll = can(actor, 'ticket:read-all')

    return this.deps.uow.run((repos) =>
      repos.tickets.list({
        organizationId: actor.organizationId,
        ...(seesAll ? {} : { requesterId: actor.userId }),
        ...(input.status ? { status: input.status } : {}),
        ...(input.assigneeId ? { assigneeId: input.assigneeId } : {}),
        ...(input.cursor ? { after: decodeCursor(input.cursor) } : {}),
        limit: clampPageSize(input.limit),
      }),
    )
  }
}
