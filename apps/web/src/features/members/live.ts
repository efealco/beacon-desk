import { registerInvalidation } from '../../shared/realtime/invalidation-registry'
import { memberKeys } from './api'

/** Realtime mapping for the members feature: any membership change refreshes the member list. */
registerInvalidation('member.*', () => memberKeys.all)
