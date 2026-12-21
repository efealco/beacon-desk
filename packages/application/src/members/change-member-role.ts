import {
  assertCan,
  assertCanChangeRole,
  notFound,
  type Actor,
  type Role,
  type UserId,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import type { Member } from './member'

export interface ChangeMemberRoleInput {
  readonly userId: UserId
  readonly role: Role
}

export class ChangeMemberRole {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: ChangeMemberRoleInput): Promise<Member> {
    assertCan(actor, 'member:manage')

    const { member, changed } = await this.deps.uow.run(async (repos) => {
      const members = await repos.memberships.listForOrganization(actor.organizationId)
      const target = members.find((m) => m.userId === input.userId)
      if (!target) throw notFound('member', input.userId)
      assertCanChangeRole(actor, target, input.role, members)

      const user = await repos.users.findById(input.userId)
      if (!user) throw notFound('member', input.userId)

      const changedNow = target.role !== input.role
      if (changedNow) await repos.memberships.update({ ...target, role: input.role })
      return {
        member: { user, role: input.role, joinedAt: target.createdAt },
        changed: changedNow,
      }
    })

    if (changed) {
      this.deps.events.publish({
        type: 'member.updated',
        organizationId: actor.organizationId,
        actorId: actor.userId,
        userId: input.userId,
        role: input.role,
        occurredAt: this.deps.clock.now(),
      })
    }
    return member
  }
}
