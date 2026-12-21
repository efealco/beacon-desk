import type { ApplicationDependencies } from '../dependencies'
import { GetSlaPolicies } from './get-sla-policies'
import { SlaScan } from './sla-scan'
import { UpdateSlaPolicies } from './update-sla-policies'

export const createSlaModule = (deps: ApplicationDependencies) => ({
  getPolicies: new GetSlaPolicies(deps),
  updatePolicies: new UpdateSlaPolicies(deps),
  scan: new SlaScan(deps),
})

export type SlaModule = ReturnType<typeof createSlaModule>
