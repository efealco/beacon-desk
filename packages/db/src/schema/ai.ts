import { index, integer, jsonb, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type {
  AiProviderKind,
  AiSuggestionKind,
  AiSuggestionStatus,
  FailedPayload,
  ReplyPayload,
  TriagePayload,
} from '@beacon/domain'
import { organizations, users } from './identity'
import { tickets } from './tickets'

/** Stored payload: the shape depends on `kind` and `status`, see `toSuggestion` in the repository. */
export type AiSuggestionPayloadRow = TriagePayload | ReplyPayload | FailedPayload

export const aiSuggestions = pgTable(
  'ai_suggestions',
  {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<AiSuggestionKind>().notNull(),
    status: text('status').$type<AiSuggestionStatus>().notNull(),
    payload: jsonb('payload').$type<AiSuggestionPayloadRow>().notNull(),
    provider: text('provider').$type<AiProviderKind>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decidedBy: uuid('decided_by').references(() => users.id),
  },
  (t) => [
    // Matches the listing query: one ticket's suggestions, newest first.
    index('ai_suggestions_ticket_idx').on(
      t.organizationId,
      t.ticketId,
      t.createdAt.desc(),
      t.id.desc(),
    ),
  ],
)

/** One row per model call. Token counts include cache traffic folded into input. */
export const aiUsage = pgTable(
  'ai_usage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<AiSuggestionKind>().notNull(),
    provider: text('provider').$type<AiProviderKind>().notNull(),
    model: text('model').notNull(),
    inputTokens: integer('input_tokens').notNull(),
    outputTokens: integer('output_tokens').notNull(),
    latencyMs: integer('latency_ms').notNull(),
    estimatedCostUsd: numeric('estimated_cost_usd', {
      precision: 12,
      scale: 6,
      mode: 'number',
    }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('ai_usage_org_created_idx').on(t.organizationId, t.createdAt.desc())],
)
