import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { asOrganizationId, asUserId, type Actor, type ArticleId } from '@beacon/domain'
import { createApplication, randomIdGenerator, InMemoryEventBus } from '@beacon/application'
import { FakeAi, FixedClock, fakeAiProvider, fastPasswordHasher } from '@beacon/application/testing'
import { createTestDatabase } from '../testing'
import { DrizzleUnitOfWork } from '../unit-of-work'
import { organizations, users, memberships } from '../schema'
import type { Database } from '../database'

/**
 * PGlite contract tests for the knowledge base. They run the real use cases against real
 * SQL, so the generated tsvector, GIN index, websearch syntax and ts_headline are exercised.
 */
const ORG_A = asOrganizationId('6f1d7f1a-0000-4000-8000-00000000000a')
const ORG_B = asOrganizationId('6f1d7f1a-0000-4000-8000-00000000000b')
const OWNER_A: Actor = {
  userId: asUserId('6f1d7f1a-0000-4000-8000-0000000000a1'),
  organizationId: ORG_A,
  role: 'owner',
}
const REQUESTER_A: Actor = {
  userId: asUserId('6f1d7f1a-0000-4000-8000-0000000000a2'),
  organizationId: ORG_A,
  role: 'requester',
}
const OWNER_B: Actor = {
  userId: asUserId('6f1d7f1a-0000-4000-8000-0000000000b1'),
  organizationId: ORG_B,
  role: 'owner',
}

describe('knowledge articles (PGlite contract)', { timeout: 60_000 }, () => {
  let db: Database
  let close: () => Promise<void>
  let app: ReturnType<typeof createApplication>
  // Each publish advances the clock, so "newest first" never depends on two writes in one millisecond.
  let clock: FixedClock

  beforeEach(async () => {
    clock = new FixedClock()
    ;({ db, close } = await createTestDatabase())
    app = createApplication({
      uow: new DrizzleUnitOfWork(db),
      clock,
      ids: randomIdGenerator,
      events: new InMemoryEventBus(),
      passwords: fastPasswordHasher(),
      sessionTokens: {} as never,
      ai: fakeAiProvider(new FakeAi()),
    })
    const now = new Date()
    for (const [id, name] of [
      [ORG_A, 'A'],
      [ORG_B, 'B'],
    ] as const) {
      await db.insert(organizations).values({ id, name, slug: `org-${name.toLowerCase()}` })
    }
    for (const [actor, email] of [
      [OWNER_A, 'owner-a@test'],
      [REQUESTER_A, 'req-a@test'],
      [OWNER_B, 'owner-b@test'],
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
  }, 60_000)
  afterEach(() => close())

  const publish = (actor: Actor, title: string, body: string, tags?: string[]) => {
    clock.advance(1_000)
    return app.knowledge.create.execute(actor, {
      title,
      body,
      status: 'published',
      ...(tags ? { tags } : {}),
    })
  }

  it('ranks a title hit above a body hit', async () => {
    await publish(OWNER_A, 'Shipping times', 'Refunds take a while to show up on cards.')
    await publish(OWNER_A, 'Refund policy', 'Our billing rules and deadlines.')

    const { items } = await app.knowledge.search.execute(OWNER_A, { q: 'refund' })

    expect(items.map((h) => h.article.title)).toEqual(['Refund policy', 'Shipping times'])
    expect(items[0]?.rank ?? 0).toBeGreaterThan(items[1]?.rank ?? 0)
  })

  it('matches stemmed word forms: "refunds" finds "refund"', async () => {
    await publish(OWNER_A, 'Refund policy', 'Refund within 14 days.')

    const { items } = await app.knowledge.search.execute(OWNER_A, { q: 'refunds' })
    expect(items.map((h) => h.article.title)).toEqual(['Refund policy'])
  })

  it('supports websearch syntax: quoted phrases and -exclusions', async () => {
    await publish(OWNER_A, 'Exact phrase article', 'Use the "rate limit" header to back off.')
    await publish(OWNER_A, 'Loose words article', 'Rate the limit of your plan carefully.')
    await publish(OWNER_A, 'Excluded article', 'Rate limit details, but also invoices.')

    const phrase = await app.knowledge.search.execute(OWNER_A, { q: '"rate limit"' })
    expect(phrase.items.map((h) => h.article.title).sort()).toEqual([
      'Exact phrase article',
      'Excluded article',
    ])

    const excluded = await app.knowledge.search.execute(OWNER_A, { q: 'rate limit -invoices' })
    expect(excluded.items.map((h) => h.article.title)).not.toContain('Excluded article')
  })

  it('returns a snippet with <mark> highlights and escapes everything else', async () => {
    await publish(OWNER_A, 'Payments', 'Refunds go back & safe to the card. <script>x()</script>')

    const [hit] = (await app.knowledge.search.execute(OWNER_A, { q: 'refund' })).items
    expect(hit?.snippet).toContain('<mark>Refunds</mark>')
    expect(hit?.snippet).toContain('&amp;')
    expect(hit?.snippet).not.toContain('<script')
  })

  it('matches tags with weight B, so a tag word finds the article', async () => {
    await publish(OWNER_A, 'Account setup', 'How to configure the account.', ['sso'])

    const { items } = await app.knowledge.search.execute(OWNER_A, { q: 'sso' })
    expect(items.map((h) => h.article.title)).toEqual(['Account setup'])
  })

  it('keeps tenants apart in search, list and lookup', async () => {
    const own = await publish(OWNER_A, 'Refund policy', 'Refunds for org A.')
    await publish(OWNER_B, 'Refund policy B', 'Refunds for org B.')

    const searchB = await app.knowledge.search.execute(OWNER_B, { q: 'refunds' })
    expect(searchB.items.map((h) => h.article.title)).toEqual(['Refund policy B'])

    const listB = await app.knowledge.search.execute(OWNER_B, {})
    expect(listB.items.map((h) => h.article.title)).toEqual(['Refund policy B'])

    await expect(app.knowledge.get.execute(OWNER_B, own.id as ArticleId)).rejects.toMatchObject({
      kind: 'not_found',
    })
  })

  it('never returns drafts to requesters, in search, list or lookup', async () => {
    const draft = await app.knowledge.create.execute(OWNER_A, {
      title: 'Secret refund draft',
      body: 'Internal only.',
    })
    const live = await publish(OWNER_A, 'Public refund guide', 'Refund steps for customers.')

    const search = await app.knowledge.search.execute(REQUESTER_A, { q: 'refund' })
    expect(search.items.map((h) => h.article.id)).toEqual([live.id])

    const listed = await app.knowledge.search.execute(REQUESTER_A, { status: 'draft' })
    expect(listed.items.map((h) => h.article.id)).toEqual([live.id])

    await expect(
      app.knowledge.get.execute(REQUESTER_A, draft.id as ArticleId),
    ).rejects.toMatchObject({
      kind: 'not_found',
    })
  })

  it('grounding search returns published articles only', async () => {
    await app.knowledge.create.execute(OWNER_A, {
      title: 'Draft refund notes',
      body: 'Refund internal.',
    })
    await publish(OWNER_A, 'Published refund guide', 'Refund steps.')

    const hits = await app.knowledge.groundingSearch.searchPublished(ORG_A, 'refund', 5)
    expect(hits.map((h) => h.article.title)).toEqual(['Published refund guide'])
  })

  it('pages the unranked list newest first with keyset cursors', async () => {
    for (const n of [1, 2, 3]) await publish(OWNER_A, `Article ${n}`, `Body ${n}.`)

    const first = await app.knowledge.search.execute(OWNER_A, { limit: 2 })
    const rest = await app.knowledge.search.execute(OWNER_A, {
      limit: 2,
      cursor: first.nextCursor ?? '',
    })

    expect(first.items.map((h) => h.article.title)).toEqual(['Article 3', 'Article 2'])
    expect(rest.items.map((h) => h.article.title)).toEqual(['Article 1'])
    expect(rest.nextCursor).toBeNull()
  })

  it('rolls back an update and keeps the search vector in step with the text', async () => {
    const article = await publish(OWNER_A, 'Refund policy', 'Old wording.')
    await app.knowledge.update.execute(OWNER_A, {
      id: article.id as ArticleId,
      body: 'Chargebacks are handled by our bank partner.',
    })

    expect((await app.knowledge.search.execute(OWNER_A, { q: 'old wording' })).items).toHaveLength(
      0,
    )
    expect((await app.knowledge.search.execute(OWNER_A, { q: 'chargebacks' })).items).toHaveLength(
      1,
    )
  })

  it('deletes an article from search results', async () => {
    const article = await publish(OWNER_A, 'Refund policy', 'Refund details.')
    await app.knowledge.delete.execute(OWNER_A, article.id as ArticleId)

    expect((await app.knowledge.search.execute(OWNER_A, { q: 'refund' })).items).toHaveLength(0)
  })
})
