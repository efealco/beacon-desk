import { isSessionExpired, unauthenticated, type Actor, type SessionId } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export interface Authentication {
  readonly actor: Actor
  readonly sessionId: SessionId
}

/** Resolves a bearer token to an `Actor`. Called by the API on every authenticated request. */
export class Authenticate {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(token: string): Promise<Authentication> {
    const tokenHash = await this.deps.sessionTokens.hash(token)
    return this.deps.uow.run(async (repos) => {
      const session = await repos.sessions.findByTokenHash(tokenHash)
      if (!session || isSessionExpired(session, this.deps.clock.now())) throw unauthenticated()

      // Re-read the membership so a removed member loses access immediately.
      const membership = await repos.memberships.find(session.organizationId, session.userId)
      if (!membership) throw unauthenticated()

      return {
        sessionId: session.id,
        actor: {
          userId: session.userId,
          organizationId: session.organizationId,
          role: membership.role,
        },
      }
    })
  }
}
