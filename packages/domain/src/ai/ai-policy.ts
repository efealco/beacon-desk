import { isStaff } from '../identity/role'
import type { Actor } from '../identity/actor'
import { can } from '../identity/permissions'
import type { AiSuggestion } from './ai-suggestion'

/** Staff with `ai:use` may see and decide suggestions for tickets in their organization. */
export function canUseAiSuggestions(actor: Actor): boolean {
  return can(actor, 'ai:use') && isStaff(actor.role)
}

/** Suggestions are tenant data: another organization's suggestion is treated as absent. */
export function canDecideSuggestion(actor: Actor, suggestion: AiSuggestion): boolean {
  return suggestion.organizationId === actor.organizationId && canUseAiSuggestions(actor)
}
