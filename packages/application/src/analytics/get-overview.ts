import {
  acceptanceRate,
  assertCan,
  compliance,
  resolveAnalyticsRange,
  TICKET_STATUSES,
  type Actor,
  type AnalyticsRange,
  type Compliance,
  type TicketStatus,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { loadPolicyTable } from '../sla/policy-table'
import type { AnalyticsAggregates, DailyCount, MedianSample } from './ports'

export interface GetAnalyticsOverviewInput {
  /** `YYYY-MM-DD`, UTC. Defaults to the 30 days ending today. */
  readonly from?: string
  /** `YYYY-MM-DD`, UTC. Defaults to today. */
  readonly to?: string
}

export interface AnalyticsOverview {
  readonly range: { readonly from: string; readonly to: string; readonly days: number }
  readonly tickets: {
    readonly created: number
    readonly volumeByDay: readonly DailyCount[]
    readonly backlogByStatus: readonly { readonly status: TicketStatus; readonly count: number }[]
  }
  readonly responseTimes: {
    readonly firstResponse: MedianSample
    readonly resolution: MedianSample
  }
  readonly sla: {
    readonly firstResponse: Compliance
    readonly resolution: Compliance
  }
  readonly ai: {
    readonly suggestionsCreated: number
    readonly accepted: number
    readonly rejected: number
    readonly failed: number
    readonly pending: number
    /** accepted / (accepted + rejected), from 0 to 1. Null before any decision. */
    readonly acceptanceRate: number | null
    readonly calls: number
    readonly inputTokens: number
    readonly outputTokens: number
    readonly estimatedCostUsd: number
  }
}

/**
 * Owner and admin dashboard: ticket volume, backlog, response and resolution medians, SLA
 * compliance and AI usage for one reporting window.
 */
export class GetAnalyticsOverview {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: GetAnalyticsOverviewInput = {}): Promise<AnalyticsOverview> {
    assertCan(actor, 'analytics:read')
    const now = this.deps.clock.now()
    const range = resolveAnalyticsRange(input, now)

    return this.deps.uow.run(async (repos) => {
      const policies = await loadPolicyTable(repos.sla, actor.organizationId, now)
      const aggregates = await repos.analytics.overview({
        organizationId: actor.organizationId,
        range,
        now,
        policies,
      })
      return presentOverview(range, aggregates)
    })
  }
}

/** Turns raw aggregates into the dashboard view: rates, totals and a fixed status order. */
export function presentOverview(
  range: AnalyticsRange,
  data: AnalyticsAggregates,
): AnalyticsOverview {
  const { suggestions, usage } = data
  return {
    range: { from: range.from, to: range.to, days: range.days },
    tickets: {
      created: data.volume.reduce((total, day) => total + day.created, 0),
      volumeByDay: data.volume,
      backlogByStatus: TICKET_STATUSES.map((status) => ({
        status,
        count: data.backlog[status],
      })),
    },
    responseTimes: { firstResponse: data.firstResponse, resolution: data.resolution },
    sla: {
      firstResponse: compliance(data.sla.firstResponse),
      resolution: compliance(data.sla.resolution),
    },
    ai: {
      suggestionsCreated: suggestions.created,
      accepted: suggestions.accepted,
      rejected: suggestions.rejected,
      failed: suggestions.failed,
      pending: suggestions.pending,
      acceptanceRate: acceptanceRate(suggestions),
      calls: usage.calls,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      estimatedCostUsd: usage.estimatedCostUsd,
    },
  }
}
