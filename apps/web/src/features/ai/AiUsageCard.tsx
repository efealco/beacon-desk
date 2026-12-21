import { Card, Skeleton } from '../../shared/ui'
import { useAiUsage } from './api'

const usd = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 4,
})
const count = new Intl.NumberFormat('en')

/** Owners and admins only. Other roles never call the endpoint, so the card stays hidden. */
export function AiUsageCard({ enabled }: { enabled: boolean }) {
  const usage = useAiUsage(enabled)
  if (!enabled) return null
  return (
    <Card className="space-y-4 p-5" aria-labelledby="ai-usage-title">
      <h2 id="ai-usage-title" className="text-base font-semibold text-fg">
        AI usage
      </h2>
      {usage.isPending ? <Skeleton className="h-16 w-full" /> : null}
      {usage.data ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          <Stat label="Calls" value={count.format(usage.data.calls)} />
          <Stat label="Input tokens" value={count.format(usage.data.inputTokens)} />
          <Stat label="Output tokens" value={count.format(usage.data.outputTokens)} />
          <Stat label="Estimated cost" value={usd.format(usage.data.estimatedCostUsd)} />
          <Stat label="Triage calls" value={count.format(usage.data.byKind.triage.calls)} />
          <Stat label="Reply calls" value={count.format(usage.data.byKind.reply.calls)} />
        </dl>
      ) : null}
      <p className="text-xs text-fg-subtle">Estimated from list prices. Not a bill.</p>
    </Card>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="font-medium tabular-nums text-fg">{value}</dd>
    </div>
  )
}
