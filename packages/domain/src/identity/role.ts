/**
 * Membership roles inside one organization (tenant).
 *
 * - owner / admin: manage the workspace (members, SLA policies, knowledge base)
 * - agent: works tickets
 * - requester: an end customer who can only see their own tickets
 */
export const ROLES = ['owner', 'admin', 'agent', 'requester'] as const
export type Role = (typeof ROLES)[number]

export const STAFF_ROLES: readonly Role[] = ['owner', 'admin', 'agent']

export const isStaff = (role: Role): boolean => STAFF_ROLES.includes(role)
