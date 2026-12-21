import { registerInvalidation } from '../../shared/realtime/invalidation-registry'
import { knowledgeKeys } from './api'

/** Realtime mapping for the knowledge feature: article changes refresh lists and open articles. */
registerInvalidation('article.*', () => knowledgeKeys.all)
