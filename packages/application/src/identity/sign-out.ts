import type { SessionId } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export class SignOut {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(sessionId: SessionId): Promise<void> {
    await this.deps.uow.run((repos) => repos.sessions.delete(sessionId))
  }
}
