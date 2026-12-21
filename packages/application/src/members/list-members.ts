import { assertCan, ROLES, type Actor } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import type { Member } from './member'

/** Owners first, then admins, agents and requesters; alphabetical within a role. */
const byRoleThenName = (a: Member, b: Member): number =>
  ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.user.name.localeCompare(b.user.name)

export class ListMembers {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor): Promise<readonly Member[]> {
    assertCan(actor, 'member:read')

    return this.deps.uow.run(async (repos) => {
      const memberships = await repos.memberships.listForOrganization(actor.organizationId)
      const users = await repos.users.findManyByIds(memberships.map((m) => m.userId))
      const usersById = new Map(users.map((user) => [user.id, user]))

      return memberships
        .flatMap((membership): Member[] => {
          const user = usersById.get(membership.userId)
          return user ? [{ user, role: membership.role, joinedAt: membership.createdAt }] : []
        })
        .sort(byRoleThenName)
    })
  }
}
