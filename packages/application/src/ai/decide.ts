import {
  decideSuggestion,
  notFound,
  canDecideSuggestion,
  type Actor,
  type AiSuggestion,
  type AiSuggestionId,
  type SuggestionDecision,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

/**
 * Records a decision on a pending suggestion in one transaction and returns the decided
 * suggestion, together with the state it had before. Concurrent decisions cannot both win:
 * the second one reads the decided row and is refused.
 */
export async function claimSuggestion(
  deps: ApplicationDependencies,
  actor: Actor,
  id: AiSuggestionId,
  decision: SuggestionDecision,
): Promise<{ readonly before: AiSuggestion; readonly decided: AiSuggestion }> {
  const now = deps.clock.now()
  return deps.uow.run(async (repos) => {
    const before = await repos.aiSuggestions.findById(actor.organizationId, id)
    if (!before || !canDecideSuggestion(actor, before)) throw notFound('ai_suggestion', id)
    const decided = decideSuggestion(before, decision, actor.userId, now)
    await repos.aiSuggestions.update(decided)
    return { before, decided }
  })
}

/** Puts a suggestion back to its previous state when accepting it failed. */
export async function releaseSuggestion(deps: ApplicationDependencies, before: AiSuggestion) {
  await deps.uow.run((repos) => repos.aiSuggestions.update(before))
}
