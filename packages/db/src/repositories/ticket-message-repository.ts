import { and, asc, eq } from 'drizzle-orm'
import {
  asOrganizationId,
  asTicketId,
  asTicketMessageId,
  asUserId,
  type OrganizationId,
  type TicketId,
  type TicketMessage,
} from '@beacon/domain'
import type { TicketMessageRepository } from '@beacon/application'
import type { Database } from '../database'
import { ticketMessages } from '../schema'

const toTicketMessage = (row: typeof ticketMessages.$inferSelect): TicketMessage => ({
  ...row,
  id: asTicketMessageId(row.id),
  organizationId: asOrganizationId(row.organizationId),
  ticketId: asTicketId(row.ticketId),
  authorId: asUserId(row.authorId),
})

export class DrizzleTicketMessageRepository implements TicketMessageRepository {
  constructor(private readonly db: Database) {}

  async insert(message: TicketMessage) {
    await this.db.insert(ticketMessages).values(message)
  }

  async listForTicket(
    organizationId: OrganizationId,
    ticketId: TicketId,
    options: { readonly includeInternal: boolean },
  ) {
    const rows = await this.db
      .select()
      .from(ticketMessages)
      .where(
        and(
          eq(ticketMessages.organizationId, organizationId),
          eq(ticketMessages.ticketId, ticketId),
          options.includeInternal ? undefined : eq(ticketMessages.visibility, 'public'),
        ),
      )
      .orderBy(asc(ticketMessages.createdAt), asc(ticketMessages.id))
    return rows.map(toTicketMessage)
  }
}
