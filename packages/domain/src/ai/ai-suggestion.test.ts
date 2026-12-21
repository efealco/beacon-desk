import { describe, expect, it } from 'vitest'
import {
  asAiSuggestionId,
  asOrganizationId,
  asTicketId,
  asUserId,
  asArticleId,
} from '../shared/ids'
import { keepGroundedCitations } from './reply-citations'
import {
  createFailedSuggestion,
  createTriageSuggestion,
  decideSuggestion,
  type TriagePayload,
} from './ai-suggestion'
import { estimateCostUsd } from './ai-usage'
import { canDecideSuggestion, canUseAiSuggestions } from './ai-policy'

const now = new Date('2026-01-01T09:00:00.000Z')
const triagePayload: TriagePayload = {
  category: 'billing',
  suggestedPriority: 'high',
  sentiment: 'negative',
  summary: 'Customer was charged twice.',
}
const base = {
  id: asAiSuggestionId('sugg-1'),
  organizationId: asOrganizationId('org-1'),
  ticketId: asTicketId('ticket-1'),
  provider: 'demo' as const,
}

describe('AI suggestions', () => {
  it('starts pending and undecided', () => {
    const suggestion = createTriageSuggestion({ ...base, payload: triagePayload }, now)
    expect(suggestion).toMatchObject({ kind: 'triage', status: 'pending', decidedAt: null })
  })

  it('records one decision and stamps who made it', () => {
    const suggestion = createTriageSuggestion({ ...base, payload: triagePayload }, now)
    const agent = asUserId('agent-1')
    const later = new Date('2026-01-01T10:00:00.000Z')
    const accepted = decideSuggestion(suggestion, 'accepted', agent, later)
    expect(accepted).toMatchObject({ status: 'accepted', decidedBy: agent, decidedAt: later })
  })

  it('refuses a second decision with a conflict', () => {
    const suggestion = createTriageSuggestion({ ...base, payload: triagePayload }, now)
    const accepted = decideSuggestion(suggestion, 'accepted', asUserId('a'), now)
    expect(() => decideSuggestion(accepted, 'rejected', asUserId('b'), now)).toThrowError(
      expect.objectContaining({ kind: 'conflict', code: 'ai.suggestion_already_decided' }),
    )
  })

  it('never lets a failed suggestion be accepted', () => {
    const failed = createFailedSuggestion(
      { ...base, kind: 'triage', payload: { error: 'ai.invalid_output', message: 'bad' } },
      now,
    )
    expect(() => decideSuggestion(failed, 'accepted', asUserId('a'), now)).toThrowError(
      expect.objectContaining({ kind: 'validation', code: 'ai.suggestion_not_actionable' }),
    )
  })
})

describe('keepGroundedCitations', () => {
  const grounding = [
    { articleId: asArticleId('a-1'), title: 'Refund policy' },
    { articleId: asArticleId('a-2'), title: 'Billing FAQ' },
  ]

  it('drops unknown ids and duplicates, and uses the stored title', () => {
    const citations = keepGroundedCitations(
      [{ articleId: 'a-2' }, { articleId: 'made-up' }, { articleId: 'a-1' }, { articleId: 'a-2' }],
      grounding,
    )
    expect(citations).toEqual([
      { articleId: 'a-2', title: 'Billing FAQ' },
      { articleId: 'a-1', title: 'Refund policy' },
    ])
  })
})

describe('estimateCostUsd', () => {
  it('prices input at $4 and output at $20 per million tokens', () => {
    expect(estimateCostUsd({ inputTokens: 1_000_000, outputTokens: 0 })).toBe(4)
    expect(estimateCostUsd({ inputTokens: 0, outputTokens: 1_000_000 })).toBe(20)
    expect(estimateCostUsd({ inputTokens: 1500, outputTokens: 250 })).toBe(0.011)
  })
})

describe('AI policy', () => {
  const agent = {
    userId: asUserId('u'),
    organizationId: asOrganizationId('org-1'),
    role: 'agent' as const,
  }
  it('lets staff use AI but not requesters', () => {
    expect(canUseAiSuggestions(agent)).toBe(true)
    expect(canUseAiSuggestions({ ...agent, role: 'requester' })).toBe(false)
  })

  it('treats another organization suggestion as not decidable', () => {
    const suggestion = createTriageSuggestion({ ...base, payload: triagePayload }, now)
    expect(
      canDecideSuggestion({ ...agent, organizationId: asOrganizationId('org-2') }, suggestion),
    ).toBe(false)
    expect(canDecideSuggestion(agent, suggestion)).toBe(true)
  })
})
