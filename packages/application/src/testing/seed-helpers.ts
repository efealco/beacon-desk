import { asOrganizationId, asUserId, type Actor, type Role } from '@beacon/domain'
import type { TestContext } from './index'

export interface SeededMember {
  readonly actor: Actor
  readonly email: string
  readonly password: string
}

/** Inserts an organization (if needed) and one member with the given role. */
export async function seedMember(
  ctx: TestContext,
  role: Role,
  options: { organizationId?: string; email?: string } = {},
): Promise<SeededMember> {
  const now = ctx.deps.clock.now()
  const organizationId = asOrganizationId(options.organizationId ?? 'org-test')
  const userId = asUserId(ctx.deps.ids.next())
  const email = options.email ?? `${role}-${userId.slice(-4)}@example.test`
  const password = 'correct horse battery staple'
  const passwordHash = await ctx.deps.passwords.hash(password)

  await ctx.deps.uow.run(async (repos) => {
    if (!(await repos.organizations.findById(organizationId))) {
      await repos.organizations.insert({
        id: organizationId,
        name: 'Test Org',
        slug: organizationId,
        createdAt: now,
      })
    }
    await repos.users.insert({
      id: userId,
      email,
      name: `Test ${role}`,
      passwordHash,
      createdAt: now,
    })
    await repos.memberships.insert({ organizationId, userId, role, createdAt: now })
  })

  return { actor: { userId, organizationId, role }, email, password }
}
