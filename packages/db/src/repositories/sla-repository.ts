import { asc, eq, inArray } from 'drizzle-orm'
import {
  asOrganizationId,
  asTicketId,
  asUserId,
  type OrganizationId,
  type SlaPolicy,
  type Ticket,
} from '@beacon/domain'
import type { SlaNotification, SlaRepository } from '@beacon/application'
import type { Database } from '../database'
import { slaNotifications, slaPolicies, tickets } from '../schema'

const OPEN_STATUSES = ['new', 'open', 'pending'] as const

const toPolicy = (row: typeof slaPolicies.$inferSelect): SlaPolicy => ({
  organizationId: asOrganizationId(row.organizationId),
  priority: row.priority,
  firstResponseMinutes: row.firstResponseMinutes,
  resolutionMinutes: row.resolutionMinutes,
  updatedAt: row.updatedAt,
})

const toTicket = (row: typeof tickets.$inferSelect): Ticket => ({
  ...row,
  id: asTicketId(row.id),
  organizationId: asOrganizationId(row.organizationId),
  requesterId: asUserId(row.requesterId),
  assigneeId: row.assigneeId ? asUserId(row.assigneeId) : null,
})

export class DrizzleSlaRepository implements SlaRepository {
  constructor(private readonly db: Database) {}

  async listPolicies(organizationId: OrganizationId) {
    const rows = await this.db
      .select()
      .from(slaPolicies)
      .where(eq(slaPolicies.organizationId, organizationId))
    return rows.map(toPolicy)
  }

  async upsertPolicies(policies: readonly SlaPolicy[]) {
    for (const policy of policies) {
      await this.db
        .insert(slaPolicies)
        .values(policy)
        .onConflictDoUpdate({
          target: [slaPolicies.organizationId, slaPolicies.priority],
          set: {
            firstResponseMinutes: policy.firstResponseMinutes,
            resolutionMinutes: policy.resolutionMinutes,
            updatedAt: policy.updatedAt,
          },
        })
    }
  }

  async recordNotification(notification: SlaNotification) {
    const inserted = await this.db
      .insert(slaNotifications)
      .values(notification)
      .onConflictDoNothing()
      .returning({ ticketId: slaNotifications.ticketId })
    return inserted.length > 0
  }

  /** Cross-tenant by design: only the scan job calls it. Oldest first, so overdue work comes first. */
  async listOpenTicketsForScan(limit: number) {
    const rows = await this.db
      .select()
      .from(tickets)
      .where(inArray(tickets.status, [...OPEN_STATUSES]))
      .orderBy(asc(tickets.createdAt), asc(tickets.id))
      .limit(limit)
    return rows.map(toTicket)
  }
}
