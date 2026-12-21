import type { AuditEvent } from '@beacon/domain'

/** Wire format of one audit row: ISO dates, ids as strings, nothing the trail does not store. */
export const presentAuditEvent = (event: AuditEvent) => ({
  id: event.id,
  actorId: event.actorId,
  action: event.action,
  subjectType: event.subjectType,
  subjectId: event.subjectId,
  summary: event.summary,
  metadata: { ...event.metadata },
  occurredAt: event.occurredAt.toISOString(),
})
