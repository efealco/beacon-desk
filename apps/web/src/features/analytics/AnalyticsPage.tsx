import { useMemo } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useCurrentUser } from '../auth/session'
import { Card, EmptyState, PageHeader, SelectField, Skeleton } from '../../shared/ui'
import { useAnalyticsOverview } from './api'
import { AnalyticsDashboard } from './AnalyticsDashboard'
import {
  DEFAULT_RANGE_DAYS,
  parseRangeDays,
  RANGE_OPTIONS,
  windowFor,
  type RangeDays,
} from './analytics-range'

/** Owners and admins only. The nav hides the entry for everyone else; the API refuses them too. */
export function AnalyticsPage() {
  const me = useCurrentUser()
  const search = useSearch({ from: '/app/authenticated/analytics' })
  const navigate = useNavigate()
  const days = parseRangeDays(search.range ?? DEFAULT_RANGE_DAYS)
  // Recomputed when the range changes; a window that ends at midnight UTC is picked up on reload.
  const window = useMemo(() => windowFor(days, new Date()), [days])
  const overview = useAnalyticsOverview(window)

  if (me.isPending) return <Skeleton className="h-64 w-full" />
  if (me.data && me.data.role !== 'owner' && me.data.role !== 'admin') {
    return (
      <EmptyState
        title="Analytics is for owners and admins"
        description="Ask an owner or admin if you need these figures."
      />
    )
  }

  const rangeOptions = RANGE_OPTIONS.map((value) => ({
    value: String(value),
    label: `Last ${value} days`,
  }))

  return (
    <div className="space-y-8">
      <PageHeader
        title="Analytics"
        description="Volume, response and resolution times, SLA compliance and AI usage."
        actions={
          <SelectField
            label="Range"
            value={String(days)}
            options={rangeOptions}
            onChange={(event) =>
              void navigate({
                to: '/analytics',
                search: { range: parseRangeDays(event.target.value) as RangeDays },
              })
            }
          />
        }
      />
      {overview.isPending ? (
        <DashboardSkeleton />
      ) : overview.isError ? (
        <Card className="p-5">
          <p role="alert" className="text-sm text-danger">
            The dashboard could not be loaded. Try again in a moment.
          </p>
        </Card>
      ) : (
        <AnalyticsDashboard overview={overview.data} />
      )}
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <Skeleton className="h-72 w-full" />
      <Skeleton className="h-56 w-full" />
    </div>
  )
}
