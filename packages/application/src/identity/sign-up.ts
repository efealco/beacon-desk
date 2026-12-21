import {
  asOrganizationId,
  asUserId,
  assertStrongPassword,
  conflict,
  defaultSlaPolicies,
  normalizeDisplayName,
  normalizeEmail,
  normalizeOrganizationName,
  slugify,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import type { OrganizationRepository } from './ports'
import type { SignInResult } from './sign-in'
import { issueSession } from './issue-session'

export interface SignUpInput {
  readonly name: string
  readonly email: string
  readonly password: string
  readonly organizationName: string
}

/** Creates the user, a new organization and its owner membership, then signs the user in. */
export class SignUp {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(input: SignUpInput): Promise<SignInResult> {
    const name = normalizeDisplayName(input.name)
    const email = normalizeEmail(input.email)
    const organizationName = normalizeOrganizationName(input.organizationName)
    assertStrongPassword(input.password, email)

    const passwordHash = await this.deps.passwords.hash(input.password)
    const now = this.deps.clock.now()
    const userId = asUserId(this.deps.ids.next())
    const organizationId = asOrganizationId(this.deps.ids.next())

    return this.deps.uow.run(async (repos) => {
      if (await repos.users.findByEmail(email)) {
        throw conflict('user.email_taken', 'An account with this email already exists.')
      }

      const organization = {
        id: organizationId,
        name: organizationName,
        slug: await uniqueSlug(repos.organizations, slugify(organizationName)),
        createdAt: now,
      }
      const user = { id: userId, email, name, passwordHash, createdAt: now }

      await repos.organizations.insert(organization)
      await repos.users.insert(user)
      await repos.memberships.insert({ organizationId, userId, role: 'owner', createdAt: now })
      await repos.sla.upsertPolicies(defaultSlaPolicies(organizationId, now))

      const session = await issueSession(this.deps, repos.sessions, userId, organizationId)
      return {
        token: session.token,
        expiresAt: session.expiresAt,
        actor: { userId, organizationId, role: 'owner' },
        user,
        organization,
      }
    })
  }
}

/** `acme`, then `acme-2`, `acme-3`, ... until a free slug is found. */
async function uniqueSlug(organizations: OrganizationRepository, base: string): Promise<string> {
  let candidate = base
  for (let suffix = 2; await organizations.findBySlug(candidate); suffix++) {
    candidate = `${base}-${suffix}`
  }
  return candidate
}
