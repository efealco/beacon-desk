import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createApplication,
  InMemoryEventBus,
  randomIdGenerator,
  systemClock,
  type Application,
} from '@beacon/application'
import { FakeAi, fakeAiProvider, fastPasswordHasher } from '@beacon/application/testing'
import { asOrganizationId, asUserId, type Actor } from '@beacon/domain'
import { createTestDatabase } from '../testing'
import { DrizzleUnitOfWork } from '../unit-of-work'
import { memberships, organizations, users } from '../schema'
import type { Database } from '../database'

/** PGlite contract tests for AI suggestions and usage: the real use cases over real SQL. */
const ORG_A = asOrganizationId('7a2e0c10-0000-4000-8000-00000000000a')
const ORG_B = asOrganizationId('7a2e0c10-0000-4000-8000-00000000000b')
const AGENT_A: Actor = {
  userId: asUserId('7a2e0c10-0000-4000-8000-0000000000a1'),
  organizationId: ORG_A,
  role: 'agent',
}
const REQUESTER_A: Actor = {
  userId: asUserId('7a2e0c10-0000-4000-8000-0000000000a2'),
  organizationId: ORG_A,
  role: 'requester',
}
const AGENT_B: Actor = {
  userId: asUserId('7a2e0c10-0000-4000-8000-0000000000b1'),
  organizationId: ORG_B,
  role: 'agent',
}

describe('AI suggestions and usage (PGlite contract)', { timeout: 60_000 }, () => {
  let db: Database
  let close: () => Promise<void>
  let app: Application
  let ai: FakeAi

  beforeEach(async () => {
    ;({ db, close } = await createTestDatabase())
    ai = new FakeAi()
    app = createApplication({
      uow: new DrizzleUnitOfWork(db),
      clock: systemClock,
      ids: randomIdGenerator,
      events: new InMemoryEventBus(),
      passwords: fastPasswordHasher(),
      sessionTokens: {} as never,
      ai: fakeAiProvider(ai),
    })
    const now = new Date()
    await db.insert(organizations).values([
      { id: ORG_A, name: 'A', slug: 'org-a' },
      { id: ORG_B, name: 'B', slug: 'org-b' },
    ])
    for (const [actor, email] of [
      [AGENT_A, 'agent-a@example.test'],
      [REQUESTER_A, 'requester-a@example.test'],
      [AGENT_B, 'agent-b@example.test'],
    ] as const) {
      await db
        .insert(users)
        .values({ id: actor.userId, email, name: email, passwordHash: 'x', createdAt: now })
      await db.insert(memberships).values({
        organizationId: actor.organizationId,
        userId: actor.userId,
        role: actor.role,
        createdAt: now,
      })
    }
  })
  afterEach(() => close())

  it('stores triage suggestions, applies them on accept and keeps the audit fields', async () => {
    const ticket = await app.tickets.create.execute(REQUESTER_A, {
      subject: 'Charged twice',
      description: 'Two charges for one order.',
    })

    const suggestion = await app.ai.triageTicket.execute(AGENT_A, ticket.id)
    expect(suggestion).toMatchObject({
      kind: 'triage',
      status: 'pending',
      payload: { suggestedPriority: 'high' },
    })

    const accepted = await app.ai.acceptSuggestion.execute(AGENT_A, { suggestionId: suggestion.id })
    expect(accepted).toMatchObject({ status: 'accepted', decidedBy: AGENT_A.userId })
    expect((await app.tickets.get.execute(AGENT_A, ticket.id)).priority).toBe('high')

    const [listed] = await app.ai.listSuggestions.execute(AGENT_A, ticket.id)
    expect(listed).toMatchObject({
      id: suggestion.id,
      status: 'accepted',
      decidedBy: AGENT_A.userId,
    })
    expect(listed?.decidedAt).toBeInstanceOf(Date)
  })

  it('round-trips reply drafts with citations and failed outputs', async () => {
    const ticket = await app.tickets.create.execute(REQUESTER_A, {
      subject: 'Refund question',
      description: 'When will I get my refund?',
    })
    const owner = { ...AGENT_A, role: 'owner' as const }
    const article = await app.knowledge.create.execute(owner, {
      title: 'Refund timing',
      body: 'Refunds arrive within 14 days.',
      status: 'published',
    })
    ai.replyOutput = {
      body: 'Refunds take up to 14 days.',
      citations: [{ articleId: article.id, title: 'x' }],
    }
    const draft = await app.ai.draftReply.execute(AGENT_A, ticket.id)
    expect(draft).toMatchObject({
      kind: 'reply',
      payload: { citations: [{ articleId: article.id, title: 'Refund timing' }] },
    })

    ai.failure = 'invalid_output'
    const failed = await app.ai.triageTicket.execute(AGENT_A, ticket.id)
    expect(failed).toMatchObject({ status: 'failed', payload: { error: 'ai.invalid_output' } })
  })

  it('isolates suggestions by organization', async () => {
    const ticket = await app.tickets.create.execute(REQUESTER_A, {
      subject: 'Private ticket',
      description: 'Tenant A only.',
    })
    const suggestion = await app.ai.triageTicket.execute(AGENT_A, ticket.id)

    await expect(app.ai.listSuggestions.execute(AGENT_B, ticket.id)).rejects.toMatchObject({
      kind: 'not_found',
    })
    await expect(app.ai.rejectSuggestion.execute(AGENT_B, suggestion.id)).rejects.toMatchObject({
      kind: 'not_found',
    })
  })

  it('sums usage per kind for owners and admins', async () => {
    const ticket = await app.tickets.create.execute(REQUESTER_A, {
      subject: 'Usage ticket',
      description: 'Counting tokens.',
    })
    await app.ai.triageTicket.execute(AGENT_A, ticket.id)
    await app.ai.triageTicket.execute(AGENT_A, ticket.id)
    const owner = { ...AGENT_A, role: 'owner' as const }

    const summary = await app.ai.getUsageSummary.execute(owner)
    expect(summary).toMatchObject({
      calls: 2,
      inputTokens: 200,
      outputTokens: 100,
      byKind: { triage: { calls: 2 }, reply: { calls: 0 } },
    })
    expect(summary.estimatedCostUsd).toBeCloseTo((200 * 4 + 100 * 20) / 1_000_000, 9)
  })
})
