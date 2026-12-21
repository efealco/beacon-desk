import type { Authentication } from './authenticate'
import type { ApplicationDependencies } from '../dependencies'

export class SignOut {
  constructor(private readonly deps: ApplicationDependencies) {}

  /** Deletes the caller's session. Takes the resolved authentication, so the event has its actor. */
  async execute(auth: Authentication): Promise<void> {
    await this.deps.uow.run((repos) => repos.sessions.delete(auth.sessionId))
    this.deps.events.publish({
      type: 'auth.signed_out',
      organizationId: auth.actor.organizationId,
      actorId: auth.actor.userId,
      userId: auth.actor.userId,
      sessionId: auth.sessionId,
      occurredAt: this.deps.clock.now(),
    })
  }
}
