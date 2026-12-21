import { registerInvalidation } from '../../shared/realtime/invalidation-registry'
import { analyticsKeys } from './api'

/** Ticket and AI events change the counts, so the dashboard refetches on any of them. */
registerInvalidation('ticket.*', () => analyticsKeys.all)
registerInvalidation('ai.*', () => analyticsKeys.all)
