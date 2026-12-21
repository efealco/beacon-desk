import { unauthenticated, type Actor, type Organization, type User } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export interface CurrentUser {
  readonly actor: Actor
  readonly user: User
  readonly organization: Organization
}

export class GetCurrentUser {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor): Promise<CurrentUser> {
    return this.deps.uow.run(async (repos) => {
      const [user, organization] = await Promise.all([
        repos.users.findById(actor.userId),
        repos.organizations.findById(actor.organizationId),
      ])
      if (!user || !organization) throw unauthenticated()
      return { actor, user, organization }
    })
  }
}
