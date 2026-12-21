import {
  assertCan,
  assertSlaTargets,
  TICKET_PRIORITIES,
  validationError,
  type Actor,
  type SlaPolicy,
  type SlaTargets,
  type TicketPriority,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export interface SlaPolicyChange extends SlaTargets {
  readonly priority: TicketPriority
}

export interface UpdateSlaPoliciesInput {
  /** Exactly one entry per priority. The whole table is replaced, so edits are atomic. */
  readonly policies: readonly SlaPolicyChange[]
}

export class UpdateSlaPolicies {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: UpdateSlaPoliciesInput): Promise<readonly SlaPolicy[]> {
    assertCan(actor, 'sla:manage')
    assertCompleteTable(input.policies)
    const now = this.deps.clock.now()
    const policies: SlaPolicy[] = input.policies.map((change) => ({
      organizationId: actor.organizationId,
      priority: change.priority,
      ...assertSlaTargets(change),
      updatedAt: now,
    }))
    await this.deps.uow.run((repos) => repos.sla.upsertPolicies(policies))
    return policies
  }
}

/** Every priority must appear exactly once; partial tables would leave the rest unclear. */
function assertCompleteTable(changes: readonly SlaPolicyChange[]): void {
  const seen = new Set(changes.map((change) => change.priority))
  const complete =
    changes.length === TICKET_PRIORITIES.length &&
    seen.size === TICKET_PRIORITIES.length &&
    TICKET_PRIORITIES.every((priority) => seen.has(priority))
  if (!complete) {
    throw validationError(
      'sla.incomplete_policies',
      'Provide exactly one policy for each priority: low, normal, high and urgent.',
    )
  }
}
