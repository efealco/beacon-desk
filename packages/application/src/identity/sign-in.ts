import {
  asOrganizationId,
  normalizeEmail,
  unauthenticated,
  type Actor,
  type Organization,
  type User,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { issueSession } from './issue-session'

export interface SignInInput {
  readonly email: string
  readonly password: string
  /** Pick a workspace when the user belongs to several. Defaults to the first membership. */
  readonly organizationId?: string
}

export interface SignInResult {
  readonly token: string
  readonly expiresAt: Date
  readonly actor: Actor
  readonly user: User
  readonly organization: Organization
}

// Verifying against a dummy hash keeps response time similar for unknown emails.
const DUMMY_HASH =
  'pbkdf2-sha256$600000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'

const invalidCredentials = () => unauthenticated('Email or password is incorrect.')

export class SignIn {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(input: SignInInput): Promise<SignInResult> {
    const email = normalizeEmail(input.email)

    return this.deps.uow.run(async (repos) => {
      const user = await repos.users.findByEmail(email)
      const passwordOk = await this.deps.passwords.verify(
        input.password,
        user?.passwordHash ?? DUMMY_HASH,
      )
      if (!user || !passwordOk) throw invalidCredentials()

      const memberships = await repos.memberships.listForUser(user.id)
      const membership = input.organizationId
        ? memberships.find((m) => m.organizationId === asOrganizationId(input.organizationId ?? ''))
        : memberships[0]
      if (!membership) throw invalidCredentials()

      const organization = await repos.organizations.findById(membership.organizationId)
      if (!organization) throw invalidCredentials()

      const session = await issueSession(this.deps, repos.sessions, user.id, organization.id)
      return {
        token: session.token,
        expiresAt: session.expiresAt,
        actor: { userId: user.id, organizationId: organization.id, role: membership.role },
        user,
        organization,
      }
    })
  }
}
