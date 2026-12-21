import { Card, EmptyState } from '../../shared/ui'
import type { AnalyticsOverviewDto } from './api'
import { BacklogChart } from './BacklogChart'
import { KpiTiles } from './KpiTiles'
import { VolumeChart } from './VolumeChart'

/** The filled dashboard: KPI tiles, the daily volume chart and the backlog by status. */
export function AnalyticsDashboard({ overview }: { readonly overview: AnalyticsOverviewDto }) {
  const { range, tickets } = overview
  return (
    <div className="space-y-6">
      <p className="text-sm text-fg-muted">
        Showing {range.from} to {range.to} ({range.days} days, UTC). Estimates use list prices.
      </p>
      <KpiTiles overview={overview} />
      <Card className="p-5">
        <section aria-labelledby="volume-title" className="space-y-4">
          <h2 id="volume-title" className="text-base font-semibold text-fg">
            Tickets created per day
          </h2>
          {tickets.created > 0 ? (
            <VolumeChart data={tickets.volumeByDay} />
          ) : (
            <EmptyState
              title="No tickets in this range"
              description="Pick a longer range to see ticket volume."
            />
          )}
        </section>
      </Card>
      <Card className="p-5">
        <section aria-labelledby="backlog-title" className="space-y-4">
          <div className="space-y-1">
            <h2 id="backlog-title" className="text-base font-semibold text-fg">
              Backlog by status
            </h2>
            <p className="text-xs text-fg-subtle">Current tickets, not limited to the range.</p>
          </div>
          <BacklogChart data={tickets.backlogByStatus} />
        </section>
      </Card>
    </div>
  )
}
