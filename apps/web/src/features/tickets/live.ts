import { registerInvalidation } from '../../shared/realtime/invalidation-registry'
import { ticketKeys } from './api'

/** Realtime mapping for the tickets feature: any ticket event makes the ticket caches stale. */
registerInvalidation('ticket.*', () => ticketKeys.all)
