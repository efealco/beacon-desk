import { registerInvalidation } from '../../shared/realtime/invalidation-registry'
import { aiKeys } from './api'

/** Realtime mapping for the AI feature: suggestion events refresh the suggestion lists. */
registerInvalidation('ai.*', () => aiKeys.all)
