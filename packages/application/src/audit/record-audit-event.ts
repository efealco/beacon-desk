import { asAuditEventId, createAuditEvent, type AuditEvent } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import type { AppEvent } from '../events/app-event'
import { auditEntryFor } from './audit-entry'

/**
 * Writes the audit row for one committed event. Runs in its own transaction after the
 * change committed, so an audit failure never rolls back the change it describes.
 */
export class RecordAuditEvent {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(event: AppEvent): Promise<AuditEvent> {
    const row = createAuditEvent(asAuditEventId(this.deps.ids.next()), auditEntryFor(event))
    await this.deps.uow.run((repos) => repos.auditEvents.insert(row))
    return row
  }
}
