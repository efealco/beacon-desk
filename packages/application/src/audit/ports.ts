import type { AuditEvent, OrganizationId, UserId } from '@beacon/domain'
import type { CursorPosition } from '../shared/pagination'

export interface AuditEventQuery {
  readonly organizationId: OrganizationId
  readonly action?: string
  readonly actorId?: UserId
  /** Keyset position on (occurredAt, id), newest first. `createdAt` holds `occurredAt`. */
  readonly after?: CursorPosition
  /** Rows to return. The adapter may be asked for one more row to detect a next page. */
  readonly limit: number
}

export interface AuditEventRepository {
  /** Append-only. Rows are never updated or deleted. */
  insert(event: AuditEvent): Promise<void>
  /** Newest first, ordered by (occurredAt, id). Tenant-scoped by `organizationId`. */
  list(query: AuditEventQuery): Promise<readonly AuditEvent[]>
}
