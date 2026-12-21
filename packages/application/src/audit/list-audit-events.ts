import { assertCan, asUserId, type Actor, type AuditEvent, type UserId } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { clampPageSize, decodeCursor, encodeCursor, type Page } from '../shared/pagination'

export interface ListAuditEventsInput {
  readonly cursor?: string
  readonly limit?: number
  readonly action?: string
  readonly actorId?: UserId | string
}

/** Owners and admins read the trail of their own organization, newest first. */
export class ListAuditEvents {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: ListAuditEventsInput = {}): Promise<Page<AuditEvent>> {
    assertCan(actor, 'audit:read')
    const limit = clampPageSize(input.limit)
    const rows = await this.deps.uow.run((repos) =>
      repos.auditEvents.list({
        organizationId: actor.organizationId,
        ...(input.action ? { action: input.action } : {}),
        ...(input.actorId ? { actorId: asUserId(input.actorId) } : {}),
        ...(input.cursor ? { after: decodeCursor(input.cursor) } : {}),
        limit: limit + 1,
      }),
    )
    const items = rows.slice(0, limit)
    const last = items.at(-1)
    return {
      items,
      nextCursor:
        rows.length > limit && last
          ? encodeCursor({ createdAt: last.occurredAt, id: last.id })
          : null,
    }
  }
}
