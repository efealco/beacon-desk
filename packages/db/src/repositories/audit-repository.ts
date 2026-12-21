import { and, desc, eq, lt, or, type SQL } from 'drizzle-orm'
import { asAuditEventId, asOrganizationId, asUserId, type AuditEvent } from '@beacon/domain'
import type { AuditEventQuery, AuditEventRepository } from '@beacon/application'
import type { Database } from '../database'
import { auditEvents } from '../schema'

type AuditRow = typeof auditEvents.$inferSelect

const toAuditEvent = (row: AuditRow): AuditEvent => ({
  id: asAuditEventId(row.id),
  organizationId: asOrganizationId(row.organizationId),
  actorId: row.actorId ? asUserId(row.actorId) : null,
  action: row.action,
  subjectType: row.subjectType,
  subjectId: row.subjectId,
  summary: row.summary,
  metadata: row.metadata,
  occurredAt: row.occurredAt,
})

export class DrizzleAuditEventRepository implements AuditEventRepository {
  constructor(private readonly db: Database) {}

  async insert(event: AuditEvent): Promise<void> {
    await this.db.insert(auditEvents).values({
      id: event.id,
      organizationId: event.organizationId,
      actorId: event.actorId,
      action: event.action,
      subjectType: event.subjectType,
      subjectId: event.subjectId,
      summary: event.summary,
      metadata: { ...event.metadata },
      occurredAt: event.occurredAt,
    })
  }

  async list(query: AuditEventQuery): Promise<readonly AuditEvent[]> {
    const conditions: SQL[] = [eq(auditEvents.organizationId, query.organizationId)]
    if (query.action) conditions.push(eq(auditEvents.action, query.action))
    if (query.actorId) conditions.push(eq(auditEvents.actorId, query.actorId))
    if (query.after) {
      const { createdAt, id } = query.after
      conditions.push(
        or(
          lt(auditEvents.occurredAt, createdAt),
          and(eq(auditEvents.occurredAt, createdAt), lt(auditEvents.id, id)),
        ) as SQL,
      )
    }
    const rows = await this.db
      .select()
      .from(auditEvents)
      .where(and(...conditions))
      .orderBy(desc(auditEvents.occurredAt), desc(auditEvents.id))
      .limit(query.limit)
    return rows.map(toAuditEvent)
  }
}
