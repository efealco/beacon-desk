import { registerInvalidation } from '../../shared/realtime/invalidation-registry'
import { ticketKeys } from '../tickets/api'

/** SLA events change the SLA state shown on tickets, so the ticket caches go stale. */
registerInvalidation('sla.*', () => ticketKeys.all)

/** Event type that SlaAlerts turns into a toast. */
export const SLA_BREACHED = 'sla.breached'
