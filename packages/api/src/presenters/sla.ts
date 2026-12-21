import type { SlaPolicy } from '@beacon/domain'

/** Policy -> wire format. Dates leave the API as ISO strings. */
export const presentSlaPolicy = (policy: SlaPolicy) => ({
  priority: policy.priority,
  firstResponseMinutes: policy.firstResponseMinutes,
  resolutionMinutes: policy.resolutionMinutes,
  updatedAt: policy.updatedAt.toISOString(),
})
