import type { AnalyticsRange, OrganizationId, OutcomeCounts, TicketStatus } from '@beacon/domain'
import type { SlaPolicyTable } from '../sla/ports'

/** Everything the reader needs. The use case resolves the range and the SLA policies first. */
export interface AnalyticsQuery {
  readonly organizationId: OrganizationId
  readonly range: AnalyticsRange
  /** The instant that decides which running targets are already due. */
  readonly now: Date
  readonly policies: SlaPolicyTable
}

/** Tickets created on one UTC day (`YYYY-MM-DD`). Days without tickets are present with 0. */
export interface DailyCount {
  readonly day: string
  readonly created: number
}

/** Median in minutes over `sample` tickets that reached the milestone. Null when `sample` is 0. */
export interface MedianSample {
  readonly medianMinutes: number | null
  readonly sample: number
}

/** Raw aggregates. Rates and presentation are computed in the use case, not in SQL. */
export interface AnalyticsAggregates {
  readonly volume: readonly DailyCount[]
  /** Current number of tickets per status, across the whole organization (not range-bound). */
  readonly backlog: Readonly<Record<TicketStatus, number>>
  readonly firstResponse: MedianSample
  readonly resolution: MedianSample
  readonly sla: {
    readonly firstResponse: OutcomeCounts
    readonly resolution: OutcomeCounts
  }
  readonly suggestions: {
    readonly created: number
    readonly accepted: number
    readonly rejected: number
    readonly failed: number
    readonly pending: number
  }
  readonly usage: {
    readonly calls: number
    readonly inputTokens: number
    readonly outputTokens: number
    readonly estimatedCostUsd: number
  }
}

/**
 * Aggregates over one organization. Tenant-scoped by `organizationId`. Implemented with SQL
 * aggregates in `@beacon/db` and with the same rules in memory for tests.
 */
export interface AnalyticsReader {
  overview(query: AnalyticsQuery): Promise<AnalyticsAggregates>
}
