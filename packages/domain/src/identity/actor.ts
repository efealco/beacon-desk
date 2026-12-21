import type { OrganizationId, UserId } from '../shared/ids'
import type { Role } from './role'

/**
 * Who is performing an action, resolved from the session on every request.
 * Every use case receives an `Actor`; there is no ambient "current user".
 */
export interface Actor {
  readonly userId: UserId
  readonly organizationId: OrganizationId
  readonly role: Role
}
