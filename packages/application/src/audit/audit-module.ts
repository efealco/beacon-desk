import type { ApplicationDependencies } from '../dependencies'
import { ListAuditEvents } from './list-audit-events'
import { RecordAuditEvent } from './record-audit-event'

export const createAuditModule = (deps: ApplicationDependencies) => ({
  record: new RecordAuditEvent(deps),
  list: new ListAuditEvents(deps),
})

export type AuditModule = ReturnType<typeof createAuditModule>
