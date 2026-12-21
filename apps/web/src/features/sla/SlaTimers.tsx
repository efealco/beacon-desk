import { Card, cn } from '../../shared/ui'
import type { TicketDto } from '../tickets/api'
import {
  describeDue,
  SLA_STATE_LABEL,
  SLA_STATE_TONE,
  SLA_TARGET_LABEL,
  type SlaTargetName,
} from './sla-view'
import { useNow } from './use-now'

const TARGETS: readonly SlaTargetName[] = ['firstResponse', 'resolution']

const timeFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

/** Both SLA targets of one ticket, for a detail side panel. */
export function SlaTimers({ ticket }: { readonly ticket: TicketDto }) {
  const now = useNow()
  return (
    <Card role="region" aria-label="SLA timers" className="space-y-4 p-5">
      <h2 className="text-sm font-semibold">SLA timers</h2>
      <dl className="space-y-4">
        {TARGETS.map((name) => {
          const target = ticket.sla[name]
          const tone = SLA_STATE_TONE[target.state]
          return (
            <div key={name} className="space-y-1">
              <dt className="flex items-center justify-between gap-2 text-sm font-medium">
                {SLA_TARGET_LABEL[name]}
                <span
                  className={cn('text-xs', tone === 'danger' ? 'text-danger' : 'text-fg-muted')}
                >
                  {SLA_STATE_LABEL[target.state]}
                </span>
              </dt>
              <dd className="text-xs text-fg-muted">
                {target.completedAt
                  ? `Completed ${timeFormat.format(new Date(target.completedAt))}`
                  : target.state === 'paused'
                    ? 'Not measured: the ticket is closed or resolved.'
                    : describeDue(target.dueAt, now)}
              </dd>
            </div>
          )
        })}
      </dl>
    </Card>
  )
}
