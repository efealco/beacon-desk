import { sql, type SQL } from 'drizzle-orm'
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type OrganizationId,
  type TicketStatus,
} from '@beacon/domain'
import type {
  AnalyticsAggregates,
  AnalyticsQuery,
  AnalyticsReader,
  DailyCount,
  MedianSample,
} from '@beacon/application'
import type { Database } from '../database'

/** Half-open instant window `[start, end)` on one timestamp column. */
type Window = (column: string) => SQL

/**
 * Runs a raw query and returns its rows. Drizzle types `execute` on the generic database as
 * `unknown`; both drivers (node-postgres and PGlite) resolve to `{ rows }`, so this is the one
 * place that narrows the result.
 */
async function rowsOf<T>(db: Database, query: SQL): Promise<T[]> {
  const result = (await db.execute(query)) as unknown as { rows: T[] }
  return result.rows
}

/**
 * Analytics as SQL aggregates (ADR 0010). Every statement filters by organization and by the
 * requested window, and works on UTC wall-clock timestamps so days line up with the domain.
 * The SLA outcome rules mirror `slaStatus` in the domain; the PGlite contract tests pin them.
 */
export class DrizzleAnalyticsReader implements AnalyticsReader {
  constructor(private readonly db: Database) {}

  async overview(query: AnalyticsQuery): Promise<AnalyticsAggregates> {
    const { organizationId, range, now, policies } = query
    const start = range.startsAt.toISOString()
    const end = range.endsAt.toISOString()
    const within: Window = (column) =>
      sql`${sql.raw(column)} >= ${start}::timestamptz and ${sql.raw(column)} < ${end}::timestamptz`
    const policyRows = sql.join(
      TICKET_PRIORITIES.map((priority) => {
        const policy = policies[priority]
        return sql`(${priority}::text, ${policy.firstResponseMinutes}::int, ${policy.resolutionMinutes}::int)`
      }),
      sql`, `,
    )

    const [volume, backlog, times, sla, suggestions, usage] = [
      await this.volume(organizationId, range.from, range.to, within),
      await this.backlog(organizationId),
      await this.times(organizationId, within),
      await this.sla(organizationId, policyRows, within, now.toISOString()),
      await this.suggestions(organizationId, within),
      await this.usage(organizationId, within),
    ]

    return {
      volume,
      backlog,
      firstResponse: times.firstResponse,
      resolution: times.resolution,
      sla,
      suggestions,
      usage,
    }
  }

  /** One row per day of the window. generate_series keeps days without tickets at zero. */
  private async volume(
    organizationId: OrganizationId,
    from: string,
    to: string,
    within: Window,
  ): Promise<DailyCount[]> {
    const rows = await rowsOf<{ day: string; created: number }>(
      this.db,
      sql`
      select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(c.created, 0)::int as created
      from generate_series(${from}::date::timestamp, ${to}::date::timestamp, interval '1 day') as d(day)
      left join (
        select date_trunc('day', created_at at time zone 'UTC') as day, count(*)::int as created
        from tickets
        where organization_id = ${organizationId} and ${within('created_at')}
        group by 1
      ) c on c.day = d.day
      order by d.day
    `,
    )
    return rows.map((row) => ({ day: row.day, created: row.created }))
  }

  /** Current tickets per status, zero-filled, across the whole organization. */
  private async backlog(organizationId: OrganizationId): Promise<Record<TicketStatus, number>> {
    const rows = await rowsOf<{ status: TicketStatus; count: number }>(
      this.db,
      sql`
      select status, count(*)::int as count
      from tickets
      where organization_id = ${organizationId}
      group by status
    `,
    )
    const backlog = Object.fromEntries(TICKET_STATUSES.map((s) => [s, 0])) as Record<
      TicketStatus,
      number
    >
    for (const row of rows) backlog[row.status] = row.count
    return backlog
  }

  /** Medians in minutes over tickets created in the window that reached each milestone. */
  private async times(
    organizationId: OrganizationId,
    within: Window,
  ): Promise<{ firstResponse: MedianSample; resolution: MedianSample }> {
    const rows = await rowsOf<{
      first_median: number | null
      first_sample: number
      resolution_median: number | null
      resolution_sample: number
    }>(
      this.db,
      sql`
      select
        percentile_cont(0.5) within group (
          order by extract(epoch from (first_response_at - created_at)) / 60
        ) filter (where first_response_at is not null)::float8 as first_median,
        count(first_response_at)::int as first_sample,
        percentile_cont(0.5) within group (
          order by extract(epoch from (resolved_at - created_at)) / 60
        ) filter (where resolved_at is not null)::float8 as resolution_median,
        count(resolved_at)::int as resolution_sample
      from tickets
      where organization_id = ${organizationId} and ${within('created_at')}
    `,
    )
    const row = rows[0]
    return {
      firstResponse: { medianMinutes: row?.first_median ?? null, sample: row?.first_sample ?? 0 },
      resolution: {
        medianMinutes: row?.resolution_median ?? null,
        sample: row?.resolution_sample ?? 0,
      },
    }
  }

  /**
   * Met and breached outcomes. A target is met when the milestone came by its due instant.
   * It is breached when the milestone came later, or when it is still missing past the due
   * instant on a ticket that is not resolved or closed. Other cases are not measured yet.
   */
  private async sla(
    organizationId: OrganizationId,
    policyRows: SQL,
    within: Window,
    nowIso: string,
  ) {
    const rows = await rowsOf<{
      first_met: number
      first_breached: number
      resolution_met: number
      resolution_breached: number
    }>(
      this.db,
      sql`
      with policy(priority, first_minutes, resolution_minutes) as (values ${policyRows}),
      scoped as (
        select t.status, t.first_response_at, t.resolved_at,
          t.created_at + p.first_minutes * interval '1 minute' as first_due,
          t.created_at + p.resolution_minutes * interval '1 minute' as resolution_due
        from tickets t
        join policy p on p.priority = t.priority
        where t.organization_id = ${organizationId} and ${within('t.created_at')}
      )
      select
        count(*) filter (where first_response_at <= first_due)::int as first_met,
        count(*) filter (
          where first_response_at > first_due
            or (first_response_at is null and status not in ('resolved', 'closed')
                and ${nowIso}::timestamptz >= first_due)
        )::int as first_breached,
        count(*) filter (where resolved_at <= resolution_due)::int as resolution_met,
        count(*) filter (
          where resolved_at > resolution_due
            or (resolved_at is null and status not in ('resolved', 'closed')
                and ${nowIso}::timestamptz >= resolution_due)
        )::int as resolution_breached
      from scoped
    `,
    )
    const row = rows[0]
    return {
      firstResponse: { met: row?.first_met ?? 0, breached: row?.first_breached ?? 0 },
      resolution: { met: row?.resolution_met ?? 0, breached: row?.resolution_breached ?? 0 },
    }
  }

  private async suggestions(organizationId: OrganizationId, within: Window) {
    const rows = await rowsOf<{
      created: number
      accepted: number
      rejected: number
      failed: number
      pending: number
    }>(
      this.db,
      sql`
      select
        count(*)::int as created,
        count(*) filter (where status = 'accepted')::int as accepted,
        count(*) filter (where status = 'rejected')::int as rejected,
        count(*) filter (where status = 'failed')::int as failed,
        count(*) filter (where status = 'pending')::int as pending
      from ai_suggestions
      where organization_id = ${organizationId} and ${within('created_at')}
    `,
    )
    const row = rows[0]
    return {
      created: row?.created ?? 0,
      accepted: row?.accepted ?? 0,
      rejected: row?.rejected ?? 0,
      failed: row?.failed ?? 0,
      pending: row?.pending ?? 0,
    }
  }

  private async usage(organizationId: OrganizationId, within: Window) {
    // sum() returns bigint or numeric; cast to float8 so the driver hands back JS numbers.
    const rows = await rowsOf<{
      calls: number
      input_tokens: number
      output_tokens: number
      cost: number
    }>(
      this.db,
      sql`
      select
        count(*)::int as calls,
        coalesce(sum(input_tokens), 0)::float8 as input_tokens,
        coalesce(sum(output_tokens), 0)::float8 as output_tokens,
        coalesce(sum(estimated_cost_usd), 0)::float8 as cost
      from ai_usage
      where organization_id = ${organizationId} and ${within('created_at')}
    `,
    )
    const row = rows[0]
    return {
      calls: row?.calls ?? 0,
      inputTokens: row?.input_tokens ?? 0,
      outputTokens: row?.output_tokens ?? 0,
      estimatedCostUsd: row?.cost ?? 0,
    }
  }
}
