import type { TicketPriority, TicketStatus } from '@beacon/domain'
import { Badge, type Tone } from '../../shared/ui'

const STATUS_TONE: Record<TicketStatus, Tone> = {
  new: 'info',
  open: 'warning',
  pending: 'neutral',
  resolved: 'success',
  closed: 'neutral',
}

const PRIORITY_TONE: Record<TicketPriority, Tone> = {
  low: 'neutral',
  normal: 'neutral',
  high: 'warning',
  urgent: 'danger',
}

export const TicketStatusBadge = ({ status }: { status: TicketStatus }) => (
  <Badge tone={STATUS_TONE[status]}>{status}</Badge>
)

export const TicketPriorityBadge = ({ priority }: { priority: TicketPriority }) => (
  <Badge tone={PRIORITY_TONE[priority]}>{priority}</Badge>
)
