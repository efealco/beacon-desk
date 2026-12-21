import type { Actor } from '../identity/actor'
import type { Role } from '../identity/role'
import type { Membership } from '../identity/user'
import { conflict, forbidden } from '../shared/errors'

/**
 * Membership rules for one organization. Every function is pure and takes the current
 * member list, so the invariants are checked against the state the use case just read.
 *
 * Role matrix for managing members:
 * - owner: may grant or revoke any role, including owner.
 * - admin: may add, change and remove agents and requesters only.
 * - agent, requester: may not manage members (the permission matrix blocks them earlier).
 */
const ADMIN_MANAGEABLE_ROLES: readonly Role[] = ['agent', 'requester']

export const ownerCount = (members: readonly Membership[]): number =>
  members.filter((member) => member.role === 'owner').length

/** True when `actorRole` may add, change or remove a member who has (or will have) `role`. */
export function canManageRole(actorRole: Role, role: Role): boolean {
  if (actorRole === 'owner') return true
  return actorRole === 'admin' && ADMIN_MANAGEABLE_ROLES.includes(role)
}

/** Owner-only roles are reported as `members.owner_required`. */
export function assertCanManageRole(actorRole: Role, role: Role): void {
  if (!canManageRole(actorRole, role)) {
    throw forbidden('members.owner_required', `Only an owner can manage the "${role}" role.`)
  }
}

/** An organization always keeps at least one owner. */
export function assertOwnerRemains(members: readonly Membership[]): void {
  if (ownerCount(members) === 0) {
    throw conflict('members.last_owner', 'An organization must keep at least one owner.')
  }
}

export function assertCanChangeRole(
  actor: Pick<Actor, 'role'>,
  target: Membership,
  nextRole: Role,
  members: readonly Membership[],
): void {
  assertCanManageRole(actor.role, target.role)
  assertCanManageRole(actor.role, nextRole)
  assertOwnerRemains(
    members.map((member) =>
      member.userId === target.userId ? { ...member, role: nextRole } : member,
    ),
  )
}

export function assertCanRemoveMember(
  actor: Actor,
  target: Membership,
  members: readonly Membership[],
): void {
  if (actor.userId === target.userId) {
    throw forbidden('members.cannot_remove_self', 'You cannot remove yourself from the workspace.')
  }
  assertCanManageRole(actor.role, target.role)
  assertOwnerRemains(members.filter((member) => member.userId !== target.userId))
}
