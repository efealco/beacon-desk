import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { AuditMetadata, AuditSubjectType } from '@beacon/domain'
import { organizations, users } from './identity'

/**
 * Append-only audit trail. Rows are written by the audit recorder after each committed
 * event; the application never updates or deletes them.
 */
export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    subjectType: text('subject_type').$type<AuditSubjectType>().notNull(),
    subjectId: text('subject_id'),
    summary: text('summary').notNull(),
    metadata: jsonb('metadata').$type<AuditMetadata>().notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    // Matches the newest-first listing of one organization's trail.
    index('audit_events_org_occurred_idx').on(t.organizationId, t.occurredAt.desc(), t.id.desc()),
  ],
)
