import { assertCan, type Actor } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import type { AiUsageSummary } from './ports'

/** Totals of AI calls and estimated spend for the organization. Owners and admins only. */
export class GetUsageSummary {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor): Promise<AiUsageSummary> {
    assertCan(actor, 'ai:usage')
    return this.deps.uow.run((repos) => repos.aiUsage.summarize(actor.organizationId))
  }
}

export interface AiStatus {
  readonly provider: 'claude' | 'demo'
  readonly model: string
}

/** Which adapter answers right now. Never includes a key. */
export class GetAiStatus {
  constructor(private readonly deps: ApplicationDependencies) {}

  execute(): AiStatus {
    const { kind, model } = this.deps.ai.current()
    return { provider: kind, model }
  }
}
