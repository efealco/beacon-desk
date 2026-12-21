import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { TicketMessageVisibility, TicketPriority, TicketStatus } from '@beacon/domain'
import { organizations, users } from './identity'

export const tickets = pgTable(
  'tickets',
  {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    subject: text('subject').notNull(),
    description: text('description').notNull(),
    status: text('status').$type<TicketStatus>().notNull(),
    priority: text('priority').$type<TicketPriority>().notNull(),
    requesterId: uuid('requester_id')
      .notNull()
      .references(() => users.id),
    assigneeId: uuid('assignee_id').references(() => users.id),
    firstResponseAt: timestamp('first_response_at', { withTimezone: true }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    // Matches the keyset pagination order: (organization, created_at desc, id desc).
    index('tickets_org_created_idx').on(t.organizationId, t.createdAt.desc(), t.id.desc()),
    index('tickets_org_status_idx').on(t.organizationId, t.status),
    index('tickets_org_requester_idx').on(t.organizationId, t.requesterId),
    index('tickets_org_assignee_idx').on(t.organizationId, t.assigneeId),
  ],
)

export const ticketMessages = pgTable(
  'ticket_messages',
  {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id),
    visibility: text('visibility').$type<TicketMessageVisibility>().notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('ticket_messages_org_ticket_created_idx').on(t.organizationId, t.ticketId, t.createdAt),
  ],
)
