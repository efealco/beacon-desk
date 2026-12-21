import {
  assertCan,
  validationError,
  type Actor,
  type AiSuggestion,
  type AiSuggestionId,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { AddTicketMessage } from '../tickets/add-ticket-message'
import { UpdateTicket } from '../tickets/update-ticket'
import { claimSuggestion, releaseSuggestion } from './decide'

export interface AcceptSuggestionInput {
  readonly suggestionId: AiSuggestionId
  /** Reply drafts only: the agent's edited text. Defaults to the drafted body. */
  readonly body?: string
}

/**
 * Accepting applies the suggestion through the normal use cases, so permissions, events and
 * SLA timestamps behave as if the agent had made the change by hand (ADR 0006). If that fails,
 * the suggestion is released and stays pending.
 */
export class AcceptSuggestion {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: AcceptSuggestionInput): Promise<AiSuggestion> {
    assertCan(actor, 'ai:use')
    const { before, decided } = await claimSuggestion(
      this.deps,
      actor,
      input.suggestionId,
      'accepted',
    )
    try {
      await this.apply(actor, decided, input)
    } catch (error) {
      await releaseSuggestion(this.deps, before)
      throw error
    }
    this.deps.events.publish({
      type: 'ai.suggestion_decided',
      organizationId: decided.organizationId,
      actorId: actor.userId,
      suggestionId: decided.id,
      ticketId: decided.ticketId,
      decision: 'accepted',
      occurredAt: this.deps.clock.now(),
    })
    return decided
  }

  private async apply(actor: Actor, suggestion: AiSuggestion, input: AcceptSuggestionInput) {
    if (suggestion.status === 'failed') return // Unreachable: claimSuggestion refuses failed rows.
    if (suggestion.kind === 'triage') {
      if (input.body !== undefined) {
        throw validationError('ai.body_not_applicable', 'Only reply drafts take a body.')
      }
      await new UpdateTicket(this.deps).execute(actor, {
        ticketId: suggestion.ticketId,
        priority: suggestion.payload.suggestedPriority,
      })
      return
    }
    await new AddTicketMessage(this.deps).execute(actor, {
      ticketId: suggestion.ticketId,
      body: input.body ?? suggestion.payload.body,
      visibility: 'public',
    })
  }
}

/** Rejecting records the decision and changes nothing else. */
export class RejectSuggestion {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, suggestionId: AiSuggestionId): Promise<AiSuggestion> {
    assertCan(actor, 'ai:use')
    const { decided } = await claimSuggestion(this.deps, actor, suggestionId, 'rejected')
    this.deps.events.publish({
      type: 'ai.suggestion_decided',
      organizationId: decided.organizationId,
      actorId: actor.userId,
      suggestionId: decided.id,
      ticketId: decided.ticketId,
      decision: 'rejected',
      occurredAt: this.deps.clock.now(),
    })
    return decided
  }
}
