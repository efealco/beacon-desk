import {
  slaStatus,
  TICKET_STATUSES,
  type AiSuggestion,
  type Ticket,
  type TicketStatus,
} from '@beacon/domain'
import type {
  AnalyticsAggregates,
  AnalyticsQuery,
  AnalyticsReader,
  MedianSample,
} from '../analytics/ports'
import type { InMemoryTables } from './in-memory-store'
import type { AiUsageRow } from './in-memory-ai'

/**
 * Test double with the same rules as the SQL reader: UTC days, percentile_cont medians over
 * the milestones that exist, and SLA outcomes taken from the domain `slaStatus`.
 */
export function inMemoryAnalyticsReader(tables: InMemoryTables): AnalyticsReader {
  return {
    overview: async (query: AnalyticsQuery): Promise<AnalyticsAggregates> => {
      const { organizationId, range, now, policies } = query
      const inRange = (at: Date) => at >= range.startsAt && at < range.endsAt
      const orgTickets = [...tables.tickets.values()].filter(
        (t) => t.organizationId === organizationId,
      )
      const created = orgTickets.filter((t) => inRange(t.createdAt))
      const suggestions = [...tables.aiSuggestions.values()].filter(
        (s) => s.organizationId === organizationId && inRange(s.createdAt),
      )
      const usage = tables.aiUsage.filter(
        (row: AiUsageRow) => row.organizationId === organizationId && inRange(row.createdAt),
      )
      const outcomes = created.map((t) => slaStatus(t, policies[t.priority], now))

      return {
        volume: dayKeys(range.from, range.days).map((day) => ({
          day,
          created: created.filter((t) => t.createdAt.toISOString().slice(0, 10) === day).length,
        })),
        backlog: backlogOf(orgTickets),
        firstResponse: milestone(created.map((t) => minutesBetween(t, t.firstResponseAt))),
        resolution: milestone(created.map((t) => minutesBetween(t, t.resolvedAt))),
        sla: {
          firstResponse: countOutcomes(outcomes.map((o) => o.firstResponse.state)),
          resolution: countOutcomes(outcomes.map((o) => o.resolution.state)),
        },
        suggestions: countSuggestions(suggestions),
        usage: {
          calls: usage.length,
          inputTokens: sum(usage.map((r) => r.inputTokens)),
          outputTokens: sum(usage.map((r) => r.outputTokens)),
          estimatedCostUsd: sum(usage.map((r) => r.estimatedCostUsd)),
        },
      }
    },
  }
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)

function dayKeys(from: string, days: number): string[] {
  const start = Date.parse(`${from}T00:00:00.000Z`)
  return Array.from({ length: days }, (_, i) =>
    new Date(start + i * 86_400_000).toISOString().slice(0, 10),
  )
}

function backlogOf(tickets: readonly Ticket[]): Record<TicketStatus, number> {
  const counts = Object.fromEntries(TICKET_STATUSES.map((s) => [s, 0])) as Record<
    TicketStatus,
    number
  >
  for (const ticket of tickets) counts[ticket.status] += 1
  return counts
}

function minutesBetween(ticket: Ticket, at: Date | null): number | null {
  return at ? (at.getTime() - ticket.createdAt.getTime()) / 60_000 : null
}

/** Linear-interpolated median, the same result as `percentile_cont(0.5)`. */
function milestone(values: readonly (number | null)[]): MedianSample {
  const sorted = values.filter((v): v is number => v !== null).sort((a, b) => a - b)
  if (sorted.length === 0) return { medianMinutes: null, sample: 0 }
  const position = (sorted.length - 1) * 0.5
  const low = Math.floor(position)
  const high = Math.ceil(position)
  const lowValue = sorted[low] as number
  const highValue = sorted[high] as number
  return {
    medianMinutes: lowValue + (highValue - lowValue) * (position - low),
    sample: sorted.length,
  }
}

function countOutcomes(states: readonly string[]) {
  return {
    met: states.filter((s) => s === 'met').length,
    breached: states.filter((s) => s === 'breached').length,
  }
}

function countSuggestions(rows: readonly AiSuggestion[]) {
  const count = (status: string) => rows.filter((s) => s.status === status).length
  return {
    created: rows.length,
    accepted: count('accepted'),
    rejected: count('rejected'),
    failed: count('failed'),
    pending: count('pending'),
  }
}
