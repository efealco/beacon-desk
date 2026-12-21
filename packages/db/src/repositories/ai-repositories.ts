import { and, desc, eq, sql } from 'drizzle-orm'
import {
  asAiSuggestionId,
  asOrganizationId,
  asTicketId,
  asUserId,
  type AiSuggestion,
  type AiSuggestionStatus,
  type FailedPayload,
  type OrganizationId,
  type ReplyPayload,
  type TicketId,
  type TriagePayload,
  type AiSuggestionId,
} from '@beacon/domain'
import type {
  AiSuggestionRepository,
  AiUsageRecord,
  AiUsageRepository,
  AiUsageSummary,
} from '@beacon/application'
import type { Database } from '../database'
import { aiSuggestions, aiUsage, type AiSuggestionPayloadRow } from '../schema'

type SuggestionRow = typeof aiSuggestions.$inferSelect

/**
 * Rebuilds the domain union from a row. The payload column is a validated JSON document
 * written only by the application, so the casts here are the trust boundary for it.
 */
function toSuggestion(row: SuggestionRow): AiSuggestion {
  const base = {
    id: asAiSuggestionId(row.id),
    organizationId: asOrganizationId(row.organizationId),
    ticketId: asTicketId(row.ticketId),
    provider: row.provider,
    createdAt: row.createdAt,
    decidedAt: row.decidedAt,
    decidedBy: row.decidedBy ? asUserId(row.decidedBy) : null,
  }
  const payload: AiSuggestionPayloadRow = row.payload
  if (row.status === 'failed') {
    return { ...base, kind: row.kind, status: 'failed', payload: payload as FailedPayload }
  }
  const status = decidedStatus(row.status)
  if (row.kind === 'triage') {
    return { ...base, kind: 'triage', status, payload: payload as TriagePayload }
  }
  return { ...base, kind: 'reply', status, payload: payload as ReplyPayload }
}

function decidedStatus(status: AiSuggestionStatus): 'pending' | 'accepted' | 'rejected' {
  if (status === 'pending' || status === 'accepted' || status === 'rejected') return status
  throw new Error(`Unexpected AI suggestion status "${status}" for a decidable suggestion.`)
}

export class DrizzleAiSuggestionRepository implements AiSuggestionRepository {
  constructor(private readonly db: Database) {}

  async findById(organizationId: OrganizationId, id: AiSuggestionId) {
    const [row] = await this.db
      .select()
      .from(aiSuggestions)
      .where(and(eq(aiSuggestions.organizationId, organizationId), eq(aiSuggestions.id, id)))
    return row ? toSuggestion(row) : null
  }

  async listForTicket(organizationId: OrganizationId, ticketId: TicketId) {
    const rows = await this.db
      .select()
      .from(aiSuggestions)
      .where(
        and(eq(aiSuggestions.organizationId, organizationId), eq(aiSuggestions.ticketId, ticketId)),
      )
      .orderBy(desc(aiSuggestions.createdAt), desc(aiSuggestions.id))
    return rows.map(toSuggestion)
  }

  async insert(suggestion: AiSuggestion) {
    await this.db.insert(aiSuggestions).values({
      id: suggestion.id,
      organizationId: suggestion.organizationId,
      ticketId: suggestion.ticketId,
      kind: suggestion.kind,
      status: suggestion.status,
      payload: suggestion.payload,
      provider: suggestion.provider,
      createdAt: suggestion.createdAt,
      decidedAt: suggestion.decidedAt,
      decidedBy: suggestion.decidedBy,
    })
  }

  async update(suggestion: AiSuggestion) {
    await this.db
      .update(aiSuggestions)
      .set({
        status: suggestion.status,
        decidedAt: suggestion.decidedAt,
        decidedBy: suggestion.decidedBy,
      })
      .where(
        and(
          eq(aiSuggestions.organizationId, suggestion.organizationId),
          eq(aiSuggestions.id, suggestion.id),
        ),
      )
  }
}

export class DrizzleAiUsageRepository implements AiUsageRepository {
  constructor(private readonly db: Database) {}

  async insert(record: AiUsageRecord) {
    await this.db.insert(aiUsage).values(record)
  }

  /** Totals per kind in SQL; the grand totals are sums of those groups. */
  async summarize(organizationId: OrganizationId): Promise<AiUsageSummary> {
    const rows = await this.db
      .select({
        kind: aiUsage.kind,
        calls: sql<number>`count(*)::float8`,
        inputTokens: sql<number>`coalesce(sum(${aiUsage.inputTokens}), 0)::float8`,
        outputTokens: sql<number>`coalesce(sum(${aiUsage.outputTokens}), 0)::float8`,
        cost: sql<number>`coalesce(sum(${aiUsage.estimatedCostUsd}), 0)::float8`,
      })
      .from(aiUsage)
      .where(eq(aiUsage.organizationId, organizationId))
      .groupBy(aiUsage.kind)

    const byKind = { triage: zeroGroup(), reply: zeroGroup() }
    for (const row of rows) {
      byKind[row.kind] = { calls: row.calls, estimatedCostUsd: row.cost }
    }
    const sum = (pick: (group: { calls: number; estimatedCostUsd: number }) => number) =>
      pick(byKind.triage) + pick(byKind.reply)
    const totals = rows.reduce(
      (acc, row) => ({
        inputTokens: acc.inputTokens + row.inputTokens,
        outputTokens: acc.outputTokens + row.outputTokens,
      }),
      { inputTokens: 0, outputTokens: 0 },
    )
    return {
      calls: sum((g) => g.calls),
      inputTokens: totals.inputTokens,
      outputTokens: totals.outputTokens,
      estimatedCostUsd: sum((g) => g.estimatedCostUsd),
      byKind,
    }
  }
}

const zeroGroup = () => ({ calls: 0, estimatedCostUsd: 0 })
