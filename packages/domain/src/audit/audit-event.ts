import { validationError } from '../shared/errors'
import type { AuditEventId, OrganizationId, UserId } from '../shared/ids'

/** What an audit row is about. `null` subjects are not allowed: every change names its subject. */
export const AUDIT_SUBJECT_TYPES = [
  'ticket',
  'article',
  'member',
  'session',
  'ai_suggestion',
] as const
export type AuditSubjectType = (typeof AUDIT_SUBJECT_TYPES)[number]

export const AUDIT_SUMMARY_MAX_LENGTH = 200

/** Small, non-secret facts only: ids, enums, counts and changed field names. */
export type AuditMetadataValue = string | number | boolean | null | readonly string[]
export type AuditMetadata = Readonly<Record<string, AuditMetadataValue>>

/** One row of the append-only audit trail. Never updated or deleted by the application. */
export interface AuditEvent {
  readonly id: AuditEventId
  readonly organizationId: OrganizationId
  /** `null` for system events such as SLA notifications and automatic AI triage. */
  readonly actorId: UserId | null
  /** The AppEvent type, e.g. `ticket.updated`. */
  readonly action: string
  readonly subjectType: AuditSubjectType
  readonly subjectId: string | null
  readonly summary: string
  readonly metadata: AuditMetadata
  readonly occurredAt: Date
}

export type NewAuditEvent = Omit<AuditEvent, 'id'>

/**
 * Keys that must never reach the audit trail. The mapping from events is explicit, so this
 * guard is a second line of defence against a future event carrying a secret or a message body.
 */
const FORBIDDEN_METADATA_KEY = /password|secret|token|api[_-]?key|body/i

/** Validates a new audit row and returns it with its id. Pure: the id comes from the caller. */
export function createAuditEvent(id: AuditEventId, input: NewAuditEvent): AuditEvent {
  const summary = input.summary.trim()
  if (summary.length === 0 || summary.length > AUDIT_SUMMARY_MAX_LENGTH) {
    throw validationError(
      'audit.summary_invalid',
      `An audit summary must be 1 to ${AUDIT_SUMMARY_MAX_LENGTH} characters.`,
    )
  }
  for (const key of Object.keys(input.metadata)) {
    if (FORBIDDEN_METADATA_KEY.test(key)) {
      throw validationError('audit.metadata_forbidden', `Audit metadata cannot contain "${key}".`)
    }
  }
  return { ...input, id, summary, metadata: { ...input.metadata } }
}
