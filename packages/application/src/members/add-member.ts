import {
  asUserId,
  assertCan,
  assertCanManageRole,
  assertStrongPassword,
  conflict,
  normalizeDisplayName,
  normalizeEmail,
  type Actor,
  type Role,
  type User,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import type { Repositories } from '../ports/unit-of-work'
import type { Member } from './member'

export interface AddMemberInput {
  readonly name: string
  readonly email: string
  readonly role: Role
  /** Only used when the email is new. An existing user keeps their own password. */
  readonly initialPassword: string
}

/** Adds a person to the workspace, creating their account when the email is new. */
export class AddMember {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: AddMemberInput): Promise<Member> {
    assertCan(actor, 'member:manage')
    assertCanManageRole(actor.role, input.role)
    const name = normalizeDisplayName(input.name)
    const email = normalizeEmail(input.email)

    const member = await this.deps.uow.run(async (repos) => {
      const now = this.deps.clock.now()
      const user =
        (await repos.users.findByEmail(email)) ??
        (await this.createUser(repos, { name, email, password: input.initialPassword }))

      if (await repos.memberships.find(actor.organizationId, user.id)) {
        throw conflict('members.already_member', 'This person is already a member.')
      }
      await repos.memberships.insert({
        organizationId: actor.organizationId,
        userId: user.id,
        role: input.role,
        createdAt: now,
      })
      return { user, role: input.role, joinedAt: now }
    })

    this.deps.events.publish({
      type: 'member.added',
      organizationId: actor.organizationId,
      actorId: actor.userId,
      userId: member.user.id,
      role: member.role,
      occurredAt: member.joinedAt,
    })
    return member
  }

  private async createUser(
    repos: Repositories,
    input: { name: string; email: string; password: string },
  ): Promise<User> {
    assertStrongPassword(input.password, input.email)
    const user: User = {
      id: asUserId(this.deps.ids.next()),
      email: input.email,
      name: input.name,
      passwordHash: await this.deps.passwords.hash(input.password),
      createdAt: this.deps.clock.now(),
    }
    await repos.users.insert(user)
    return user
  }
}
