import { assertCan, type Actor, type SlaPolicy } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { loadPolicyTable } from './policy-table'

/** Staff may read the policies, so agents can explain a timer. Only managers may edit them. */
export class GetSlaPolicies {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor): Promise<readonly SlaPolicy[]> {
    // `ticket:read-all` is the staff-only capability (owner, admin, agent).
    assertCan(actor, 'ticket:read-all')
    const table = await this.deps.uow.run((repos) =>
      loadPolicyTable(repos.sla, actor.organizationId, this.deps.clock.now()),
    )
    return Object.values(table)
  }
}
