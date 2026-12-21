import { assertCan, assertCanRemoveMember, notFound, type Actor, type UserId } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export interface RemoveMemberInput {
  readonly userId: UserId
}

/** Removes a membership and revokes that person's sessions in this organization. */
export class RemoveMember {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: RemoveMemberInput): Promise<void> {
    assertCan(actor, 'member:manage')

    await this.deps.uow.run(async (repos) => {
      const members = await repos.memberships.listForOrganization(actor.organizationId)
      const target = members.find((m) => m.userId === input.userId)
      if (!target) throw notFound('member', input.userId)
      assertCanRemoveMember(actor, target, members)

      await repos.memberships.delete(actor.organizationId, input.userId)
      await repos.sessions.deleteForMember(actor.organizationId, input.userId)
    })

    this.deps.events.publish({
      type: 'member.removed',
      organizationId: actor.organizationId,
      actorId: actor.userId,
      userId: input.userId,
      occurredAt: this.deps.clock.now(),
    })
  }
}
