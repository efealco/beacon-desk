import type { ReactNode } from 'react'
import { API_BASE_URL } from '../../runtime/backend'
import { Badge, Button, Card, RefreshIcon, Skeleton, cn } from '../../shared/ui'
import { ExternalLinkIcon } from '../../shared/ui/icons'
import { useHealth } from './api'

const OPENAPI_URL = `${API_BASE_URL}/openapi.json`

/** Live readout from GET /api/health, measured in this browser. */
export function HealthPanel() {
  const health = useHealth()
  const reading = health.data

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold">Live check</h2>
          <p className="text-xs text-fg-muted">
            A real request to GET /api/health, through the typed client.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => void health.refetch()}
          disabled={health.isFetching}
          className="px-2.5"
        >
          <RefreshIcon className={cn('size-4', health.isFetching && 'motion-safe:animate-spin')} />
          Check again
        </Button>
      </div>

      {health.error ? (
        <p role="alert" className="text-sm text-danger">
          The API did not respond: {health.error.message}
        </p>
      ) : null}

      {health.isPending ? (
        <div className="grid gap-3 sm:grid-cols-3" role="status" aria-label="Checking the API">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : null}

      {reading ? (
        <dl className="grid gap-3 sm:grid-cols-3">
          <Stat label="Status">
            <Badge tone="success" className="normal-case">
              {reading.status}
            </Badge>
          </Stat>
          <Stat label="Runtime">
            <Badge
              tone={reading.runtime === 'browser' ? 'info' : 'success'}
              className="normal-case"
            >
              {reading.runtime}
            </Badge>
          </Stat>
          <Stat label="Latency">
            <span className="font-mono text-sm tabular-nums">
              {reading.latencyMs.toFixed(1)} ms
            </span>
          </Stat>
        </dl>
      ) : null}

      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-4 text-sm">
        <a
          href={OPENAPI_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
        >
          OpenAPI document
          <ExternalLinkIcon className="size-3.5" />
        </a>
        {reading ? (
          <span className="text-xs text-fg-subtle">
            Server time {new Date(reading.time).toLocaleTimeString()}
          </span>
        ) : null}
      </div>
    </Card>
  )
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-canvas p-3">
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className="flex min-h-6 items-center">{children}</dd>
    </div>
  )
}
