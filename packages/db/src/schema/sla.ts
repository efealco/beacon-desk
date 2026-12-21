import { index, integer, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { SlaTarget, TicketPriority } from '@beacon/domain'
import type { SlaNotificationLevel } from '@beacon/application'
import { organizations } from './identity'
import { tickets } from './tickets'

/** One row per organization and priority. Missing rows fall back to the defaults. */
export const slaPolicies = pgTable(
  'sla_policies',
  {
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    priority: text('priority').$type<TicketPriority>().notNull(),
    firstResponseMinutes: integer('first_response_minutes').notNull(),
    resolutionMinutes: integer('resolution_minutes').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.organizationId, t.priority] })],
)

/**
 * Notifications already emitted by `sla.scan`. The primary key makes each ticket, target and
 * level unique, so a restart or an overlapping run cannot emit the same event twice.
 */
export const slaNotifications = pgTable(
  'sla_notifications',
  {
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    target: text('target').$type<SlaTarget>().notNull(),
    level: text('level').$type<SlaNotificationLevel>().notNull(),
    notifiedAt: timestamp('notified_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.ticketId, t.target, t.level] }),
    index('sla_notifications_org_idx').on(t.organizationId),
  ],
)
