import { describe, expect, it } from 'vitest'
import { asArticleId, type Actor } from '@beacon/domain'
import { createTestContext, seedMember, type SeededMember } from '../testing'
import { createApplication } from '../application'
import { InMemoryEventBus } from '../platform/in-memory-event-bus'
import { startAutoTriage } from './auto-triage'

type Ctx = ReturnType<typeof createTestContext>

async function openTicket(ctx: Ctx, requester: SeededMember) {
  return ctx.app.tickets.create.execute(requester.actor, {
    subject: 'Charged twice',
    description: 'My card was charged two times for the same order.',
  })
}

async function publishArticle(
  ctx: Ctx,
  staff: Actor,
  title: string,
  status: 'draft' | 'published',
) {
  return ctx.app.knowledge.create.execute(staff, {
    title,
    body: `${title} explains how refunds for duplicate charges work.`,
    status,
  })
}

describe('triageTicket', () => {
  it('stores a pending triage suggestion, logs usage and announces it', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)

    const suggestion = await ctx.app.ai.triageTicket.execute(agent.actor, ticket.id)

    expect(suggestion).toMatchObject({
      kind: 'triage',
      status: 'pending',
      provider: 'demo',
      payload: { category: 'billing', suggestedPriority: 'high' },
    })
    const usage = await ctx.app.ai.getUsageSummary.execute({ ...agent.actor, role: 'admin' })
    expect(usage).toMatchObject({ calls: 1, inputTokens: 100, outputTokens: 50 })
    expect(ctx.deps.events.events.map((e) => e.type)).toContain('ai.suggestion_created')
  })

  it('refuses requesters and cannot see another organization ticket', async () => {
    const ctx = createTestContext()
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)
    await expect(ctx.app.ai.triageTicket.execute(requester.actor, ticket.id)).rejects.toMatchObject(
      {
        kind: 'forbidden',
      },
    )

    const other = await seedMember(ctx, 'agent', { organizationId: 'org-other' })
    await expect(ctx.app.ai.triageTicket.execute(other.actor, ticket.id)).rejects.toMatchObject({
      kind: 'not_found',
    })
  })

  it('records refusals and invalid output as failed suggestions that cannot be accepted', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)
    ctx.fakeAi.failure = 'refused'

    const failed = await ctx.app.ai.triageTicket.execute(agent.actor, ticket.id)
    expect(failed).toMatchObject({ status: 'failed', payload: { error: 'ai.refused' } })

    await expect(
      ctx.app.ai.acceptSuggestion.execute(agent.actor, { suggestionId: failed.id }),
    ).rejects.toMatchObject({ code: 'ai.suggestion_not_actionable' })
  })

  it('maps credential and connection failures to AppErrors and stores nothing', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)

    ctx.fakeAi.failure = 'auth'
    await expect(ctx.app.ai.triageTicket.execute(agent.actor, ticket.id)).rejects.toMatchObject({
      kind: 'validation',
      code: 'ai.auth_failed',
    })
    ctx.fakeAi.failure = 'rate_limited'
    await expect(ctx.app.ai.triageTicket.execute(agent.actor, ticket.id)).rejects.toMatchObject({
      kind: 'unavailable',
      code: 'ai.rate_limited',
    })
    ctx.fakeAi.failure = 'unavailable'
    await expect(ctx.app.ai.triageTicket.execute(agent.actor, ticket.id)).rejects.toMatchObject({
      kind: 'unavailable',
      code: 'ai.unavailable',
    })
    expect(await ctx.app.ai.listSuggestions.execute(agent.actor, ticket.id)).toEqual([])
  })
})

describe('draftReply', () => {
  it('grounds the draft in published articles only and drops invented citations', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)
    const owner = await seedMember(ctx, 'owner')
    const published = await publishArticle(
      ctx,
      owner.actor,
      'Duplicate charge refunds',
      'published',
    )
    await publishArticle(ctx, owner.actor, 'Duplicate charge internal draft', 'draft')
    ctx.fakeAi.replyOutput = {
      body: 'We are sorry about the duplicate charge.',
      citations: [
        { articleId: published.id, title: 'made up title' },
        { articleId: asArticleId('not-an-article'), title: 'invented' },
      ],
    }

    const draft = await ctx.app.ai.draftReply.execute(agent.actor, ticket.id)

    expect(ctx.fakeAi.drafted[0]?.articles.map((a) => a.articleId)).toEqual([published.id])
    expect(draft).toMatchObject({
      kind: 'reply',
      status: 'pending',
      payload: { citations: [{ articleId: published.id, title: 'Duplicate charge refunds' }] },
    })
  })

  it('never shows internal notes to the model', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)
    await ctx.app.tickets.addMessage.execute(agent.actor, {
      ticketId: ticket.id,
      body: 'Internal: suspect fraud',
      visibility: 'internal',
    })
    await ctx.app.ai.draftReply.execute(agent.actor, ticket.id)
    expect(ctx.fakeAi.drafted[0]?.conversation).toBe(0)
  })
})

describe('accepting and rejecting', () => {
  it('accepting a triage suggestion applies the priority through the tickets use case', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)
    const suggestion = await ctx.app.ai.triageTicket.execute(agent.actor, ticket.id)

    const accepted = await ctx.app.ai.acceptSuggestion.execute(agent.actor, {
      suggestionId: suggestion.id,
    })

    expect(accepted).toMatchObject({ status: 'accepted', decidedBy: agent.actor.userId })
    const updated = await ctx.app.tickets.get.execute(agent.actor, ticket.id)
    expect(updated.priority).toBe('high')
    expect(ctx.deps.events.events.map((e) => e.type)).toEqual(
      expect.arrayContaining(['ticket.updated', 'ai.suggestion_decided']),
    )
  })

  it('accepting a reply posts it as a public message, with the edited body when given', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)
    const draft = await ctx.app.ai.draftReply.execute(agent.actor, ticket.id)

    await ctx.app.ai.acceptSuggestion.execute(agent.actor, {
      suggestionId: draft.id,
      body: 'Edited: the duplicate charge will be refunded today.',
    })

    const messages = await ctx.app.tickets.listMessages.execute(requester.actor, ticket.id)
    expect(messages.map((m) => m.body)).toEqual([
      'Edited: the duplicate charge will be refunded today.',
    ])
    expect(messages[0]?.visibility).toBe('public')
  })

  it('refuses a second decision and rejecting changes nothing on the ticket', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)
    const suggestion = await ctx.app.ai.triageTicket.execute(agent.actor, ticket.id)

    const rejected = await ctx.app.ai.rejectSuggestion.execute(agent.actor, suggestion.id)
    expect(rejected.status).toBe('rejected')
    await expect(
      ctx.app.ai.acceptSuggestion.execute(agent.actor, { suggestionId: suggestion.id }),
    ).rejects.toMatchObject({ kind: 'conflict' })
    expect((await ctx.app.tickets.get.execute(agent.actor, ticket.id)).priority).toBe('normal')
  })

  it('keeps the suggestion pending when applying it fails', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)
    const draft = await ctx.app.ai.draftReply.execute(agent.actor, ticket.id)

    await expect(
      ctx.app.ai.acceptSuggestion.execute(agent.actor, { suggestionId: draft.id, body: '' }),
    ).rejects.toMatchObject({ kind: 'validation' })
    const [stored] = await ctx.app.ai.listSuggestions.execute(agent.actor, ticket.id)
    expect(stored?.status).toBe('pending')
  })

  it('does not let another organization decide a suggestion', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await openTicket(ctx, requester)
    const suggestion = await ctx.app.ai.triageTicket.execute(agent.actor, ticket.id)
    const outsider = await seedMember(ctx, 'owner', { organizationId: 'org-other' })

    await expect(
      ctx.app.ai.rejectSuggestion.execute(outsider.actor, suggestion.id),
    ).rejects.toMatchObject({
      kind: 'not_found',
    })
  })
})

describe('usage and status', () => {
  it('shows usage only to owners and admins', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    await expect(ctx.app.ai.getUsageSummary.execute(agent.actor)).rejects.toMatchObject({
      kind: 'forbidden',
    })
  })

  it('reports the active provider without any key', () => {
    const ctx = createTestContext()
    expect(ctx.app.ai.getStatus.execute()).toEqual({ provider: 'demo', model: 'fake-model' })
  })
})

describe('automatic triage', () => {
  it('runs triage for each new ticket and a failure never blocks ticket creation', async () => {
    const ctx = createTestContext()
    const bus = new InMemoryEventBus()
    const app = createApplication({ ...ctx.deps, events: bus })
    const warnings: unknown[][] = []
    const originalWarn = console.warn
    console.warn = (...args: unknown[]) => void warnings.push(args)
    const stop = startAutoTriage(app, bus)
    try {
      const requester = await seedMember(ctx, 'requester')
      const agent = await seedMember(ctx, 'agent')
      const ticket = await app.tickets.create.execute(requester.actor, {
        subject: 'Cannot log in',
        description: 'The password reset link does not arrive.',
      })
      await new Promise((resolve) => setTimeout(resolve, 0))
      const suggestions = await app.ai.listSuggestions.execute(agent.actor, ticket.id)
      expect(suggestions.map((s) => s.kind)).toEqual(['triage'])

      ctx.fakeAi.failure = 'auth'
      const second = await app.tickets.create.execute(requester.actor, {
        subject: 'Second ticket',
        description: 'Failing triage must not block creation.',
      })
      expect(second.subject).toBe('Second ticket')
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(warnings).toHaveLength(1)
    } finally {
      stop()
      console.warn = originalWarn
    }
  })
})
