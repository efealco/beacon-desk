import { and, desc, eq, ilike, isNull, lt, or, type SQL } from 'drizzle-orm'
import { asOrganizationId, asTicketId, asUserId, type Ticket } from '@beacon/domain'
import { toPage, type TicketQuery, type TicketRepository } from '@beacon/application'
import type { Database } from '../database'
import { tickets } from '../schema'

const toTicket = (row: typeof tickets.$inferSelect): Ticket => ({
  ...row,
  id: asTicketId(row.id),
  organizationId: asOrganizationId(row.organizationId),
  requesterId: asUserId(row.requesterId),
  assigneeId: row.assigneeId ? asUserId(row.assigneeId) : null,
})

/** Escapes LIKE wildcards so user input is matched literally. Postgres escapes with `\` by default. */
const escapeLike = (text: string): string => text.replace(/[\\%_]/g, (char) => `\\${char}`)

export class DrizzleTicketRepository implements TicketRepository {
  constructor(private readonly db: Database) {}

  async findById(organizationId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(tickets)
      .where(and(eq(tickets.organizationId, organizationId), eq(tickets.id, id)))
    return row ? toTicket(row) : null
  }

  async list(query: TicketQuery) {
    const filters: (SQL | undefined)[] = [
      eq(tickets.organizationId, query.organizationId),
      query.requesterId ? eq(tickets.requesterId, query.requesterId) : undefined,
      query.assigneeId ? eq(tickets.assigneeId, query.assigneeId) : undefined,
      query.unassigned ? isNull(tickets.assigneeId) : undefined,
      query.status ? eq(tickets.status, query.status) : undefined,
      query.priority ? eq(tickets.priority, query.priority) : undefined,
      query.search ? searchFilter(query.search) : undefined,
      query.after
        ? or(
            lt(tickets.createdAt, query.after.createdAt),
            and(eq(tickets.createdAt, query.after.createdAt), lt(tickets.id, query.after.id)),
          )
        : undefined,
    ]
    const rows = await this.db
      .select()
      .from(tickets)
      .where(and(...filters))
      .orderBy(desc(tickets.createdAt), desc(tickets.id))
      .limit(query.limit + 1)
    return toPage(rows.map(toTicket), query.limit)
  }

  async insert(ticket: Ticket) {
    await this.db.insert(tickets).values(ticket)
  }

  async update(ticket: Ticket) {
    const { id, organizationId, ...changes } = ticket
    await this.db
      .update(tickets)
      .set(changes)
      .where(and(eq(tickets.organizationId, organizationId), eq(tickets.id, id)))
  }
}

function searchFilter(search: string): SQL | undefined {
  const pattern = `%${escapeLike(search)}%`
  return or(ilike(tickets.subject, pattern), ilike(tickets.description, pattern))
}
