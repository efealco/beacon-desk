import type { AiSuggestion, OrganizationId, TicketId } from '@beacon/domain'
import type {
  AiSuggestionRepository,
  AiUsageRecord,
  AiUsageRepository,
  AiUsageSummary,
} from '../ai/ports'

export type AiUsageRow = AiUsageRecord

export function inMemoryAiSuggestionRepository(
  table: Map<string, AiSuggestion>,
): AiSuggestionRepository {
  return {
    findById: async (organizationId, id) => {
      const row = table.get(id)
      return row?.organizationId === organizationId ? row : null
    },
    listForTicket: async (organizationId: OrganizationId, ticketId: TicketId) =>
      [...table.values()]
        .filter((row) => row.organizationId === organizationId && row.ticketId === ticketId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id)),
    insert: async (row) => void table.set(row.id, row),
    update: async (row) => {
      const current = table.get(row.id)
      if (current?.organizationId !== row.organizationId) return
      table.set(row.id, row)
    },
  }
}

export function inMemoryAiUsageRepository(rows: AiUsageRow[]): AiUsageRepository {
  return {
    insert: async (record) => void rows.push(record),
    summarize: async (organizationId): Promise<AiUsageSummary> => {
      const own = rows.filter((row) => row.organizationId === organizationId)
      const sum = (items: AiUsageRow[], pick: (row: AiUsageRow) => number) =>
        items.reduce((total, row) => total + pick(row), 0)
      const byKind = (kind: AiUsageRow['kind']) => {
        const items = own.filter((row) => row.kind === kind)
        return { calls: items.length, estimatedCostUsd: sum(items, (row) => row.estimatedCostUsd) }
      }
      return {
        calls: own.length,
        inputTokens: sum(own, (row) => row.inputTokens),
        outputTokens: sum(own, (row) => row.outputTokens),
        estimatedCostUsd: sum(own, (row) => row.estimatedCostUsd),
        byKind: { triage: byKind('triage'), reply: byKind('reply') },
      }
    },
  }
}
