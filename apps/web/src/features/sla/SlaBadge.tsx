import { Badge } from '../../shared/ui'
import {
  describeDue,
  mostUrgentTarget,
  SLA_STATE_LABEL,
  SLA_STATE_TONE,
  type TicketSlaDto,
} from './sla-view'
import { useNow } from './use-now'

/** Compact SLA state of a ticket: the most urgent target, its state and the time left. */
export function SlaBadge({ sla }: { readonly sla: TicketSlaDto }) {
  const now = useNow()
  const { target } = mostUrgentTarget(sla)
  const timing =
    target.completedAt || target.state === 'paused' ? null : describeDue(target.dueAt, now)
  return (
    <Badge tone={SLA_STATE_TONE[target.state]} className="gap-1 whitespace-nowrap">
      {/* Badge capitalizes every word; this label is a sentence, so it opts out. */}
      <span className="normal-case">SLA · {SLA_STATE_LABEL[target.state]}</span>
      {timing ? <span className="font-normal normal-case">· {timing}</span> : null}
    </Badge>
  )
}
