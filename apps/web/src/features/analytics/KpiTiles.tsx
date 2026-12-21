import type { ReactNode } from 'react'
import { cn } from '../../shared/ui'
import type { AnalyticsOverviewDto } from './api'
import { formatCount, formatMinutes, formatRate, formatUsd } from './format'

interface Tile {
  readonly label: string
  readonly value: string
  readonly hint: ReactNode
}

/** The headline figures of the window. Every tile says what it counts in its hint. */
export function KpiTiles({ overview }: { readonly overview: AnalyticsOverviewDto }) {
  const { responseTimes, sla, ai } = overview
  const tokens = ai.inputTokens + ai.outputTokens
  const tiles: Tile[] = [
    {
      label: 'Median first response',
      value: formatMinutes(responseTimes.firstResponse.medianMinutes),
      hint: `${formatCount(responseTimes.firstResponse.sample)} tickets with a reply`,
    },
    {
      label: 'Median resolution',
      value: formatMinutes(responseTimes.resolution.medianMinutes),
      hint: `${formatCount(responseTimes.resolution.sample)} tickets resolved`,
    },
    {
      label: 'SLA: first response',
      value: formatRate(sla.firstResponse.rate),
      hint: `${formatCount(sla.firstResponse.met)} of ${formatCount(sla.firstResponse.measured)} met target`,
    },
    {
      label: 'SLA: resolution',
      value: formatRate(sla.resolution.rate),
      hint: `${formatCount(sla.resolution.met)} of ${formatCount(sla.resolution.measured)} met target`,
    },
    {
      label: 'AI acceptance rate',
      value: formatRate(ai.acceptanceRate),
      hint: `${formatCount(ai.accepted)} accepted, ${formatCount(ai.rejected)} rejected`,
    },
    {
      label: 'AI spend (estimated)',
      value: formatUsd(ai.estimatedCostUsd),
      hint: `${formatCount(ai.calls)} calls, ${formatCount(tokens)} tokens`,
    },
  ]

  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className={cn('h-full rounded-xl border border-border bg-surface p-4 shadow-card')}
        >
          <dt className="text-sm text-fg-muted">{tile.label}</dt>
          <dd className="mt-1 text-2xl font-semibold tracking-tight text-fg tabular-nums">
            {tile.value}
          </dd>
          <dd className="mt-1 text-xs text-fg-subtle">{tile.hint}</dd>
        </div>
      ))}
    </dl>
  )
}
