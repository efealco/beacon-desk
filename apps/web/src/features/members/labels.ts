import type { Role } from '@beacon/domain'

/** Human labels for roles, used in selects. */
export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  agent: 'Agent',
  requester: 'Requester',
}
