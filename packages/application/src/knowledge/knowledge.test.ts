import { describe, expect, it } from 'vitest'
import { asArticleId, type ArticleId } from '@beacon/domain'
import { createTestContext, seedMember } from '../testing'

const body = 'Refunds are issued to the original payment method within 14 days.'

async function createArticle(
  ctx: ReturnType<typeof createTestContext>,
  actor: Parameters<
    ReturnType<typeof createTestContext>['app']['knowledge']['create']['execute']
  >[0],
  overrides: {
    title?: string
    body?: string
    tags?: string[]
    status?: 'draft' | 'published'
  } = {},
) {
  return ctx.app.knowledge.create.execute(actor, {
    title: overrides.title ?? 'Refund policy',
    body: overrides.body ?? body,
    ...(overrides.tags ? { tags: overrides.tags } : {}),
    ...(overrides.status ? { status: overrides.status } : {}),
  })
}

describe('knowledge use cases', () => {
  it('creates a draft by default and publishes when asked', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')

    const draft = await createArticle(ctx, owner.actor)
    const live = await createArticle(ctx, owner.actor, {
      title: 'Live article',
      status: 'published',
    })

    expect(draft).toMatchObject({
      status: 'draft',
      publishedAt: null,
      authorId: owner.actor.userId,
    })
    expect(live.status).toBe('published')
    expect(ctx.deps.events.events).toEqual([
      expect.objectContaining({ type: 'article.published', articleId: live.id }),
    ])
  })

  it('forbids requesters and agents from managing articles', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const requester = await seedMember(ctx, 'requester')

    await expect(createArticle(ctx, agent.actor)).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'permission.knowledge:manage',
    })
    await expect(createArticle(ctx, requester.actor)).rejects.toMatchObject({ kind: 'forbidden' })
  })

  it('updates title, body, tags and status in one change and publishes', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    const draft = await createArticle(ctx, owner.actor, { tags: ['billing'] })
    ctx.deps.events.events.length = 0

    const updated = await ctx.app.knowledge.update.execute(owner.actor, {
      id: asArticleId(draft.id),
      title: 'Refunds and credits',
      tags: ['billing', 'refunds'],
      status: 'published',
    })

    expect(updated).toMatchObject({
      title: 'Refunds and credits',
      tags: ['billing', 'refunds'],
      status: 'published',
    })
    expect(ctx.deps.events.events.map((e) => e.type)).toEqual([
      'article.updated',
      'article.published',
    ])
  })

  it('does not publish again when an article is only edited', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    const live = await createArticle(ctx, owner.actor, { status: 'published' })
    ctx.deps.events.events.length = 0

    await ctx.app.knowledge.update.execute(owner.actor, {
      id: asArticleId(live.id),
      body: 'New body text.',
    })

    expect(ctx.deps.events.events.map((e) => e.type)).toEqual(['article.updated'])
  })

  it('deletes an article and publishes article.deleted', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    const article = await createArticle(ctx, owner.actor)

    await ctx.app.knowledge.delete.execute(owner.actor, asArticleId(article.id))

    await expect(
      ctx.app.knowledge.get.execute(owner.actor, asArticleId(article.id)),
    ).rejects.toMatchObject({ kind: 'not_found' })
    expect(ctx.deps.events.events.at(-1)).toMatchObject({ type: 'article.deleted' })
  })

  it('hides drafts from requesters as not found, and lets staff read them', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    const requester = await seedMember(ctx, 'requester')
    const draft = await createArticle(ctx, owner.actor)

    await expect(
      ctx.app.knowledge.get.execute(requester.actor, asArticleId(draft.id)),
    ).rejects.toMatchObject({ kind: 'not_found', code: 'article.not_found' })
    expect((await ctx.app.knowledge.get.execute(owner.actor, asArticleId(draft.id))).id).toBe(
      draft.id,
    )
  })

  it('never lets another organization see or change an article', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner', { organizationId: 'org-a' })
    const outsider = await seedMember(ctx, 'owner', { organizationId: 'org-b' })
    const article = await createArticle(ctx, owner.actor, { status: 'published' })
    const id = asArticleId(article.id)

    await expect(ctx.app.knowledge.get.execute(outsider.actor, id)).rejects.toMatchObject({
      kind: 'not_found',
    })
    await expect(
      ctx.app.knowledge.update.execute(outsider.actor, { id, title: 'Hijacked' }),
    ).rejects.toMatchObject({ kind: 'not_found' })
    await expect(ctx.app.knowledge.delete.execute(outsider.actor, id)).rejects.toMatchObject({
      kind: 'not_found',
    })
  })

  it('rejects invalid tags without changing the article', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    const article = await createArticle(ctx, owner.actor)
    ctx.deps.events.events.length = 0

    await expect(
      ctx.app.knowledge.update.execute(owner.actor, {
        id: asArticleId(article.id),
        tags: ['Not A Slug'],
      }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'knowledge.invalid_tag' })
    expect(ctx.deps.events.events).toEqual([])
  })

  it('lists newest first with a cursor, and forces requesters to published articles', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    const requester = await seedMember(ctx, 'requester')
    for (const n of [1, 2, 3]) {
      await createArticle(ctx, owner.actor, {
        title: `Article ${n}`,
        status: n === 2 ? 'draft' : 'published',
      })
      ctx.deps.clock.advance(1_000)
    }

    const first = await ctx.app.knowledge.search.execute(owner.actor, { limit: 2 })
    const second = await ctx.app.knowledge.search.execute(owner.actor, {
      limit: 2,
      cursor: first.nextCursor ?? '',
    })
    expect(first.items.map((h) => h.article.title)).toEqual(['Article 3', 'Article 2'])
    expect(second.items.map((h) => h.article.title)).toEqual(['Article 1'])
    expect(first.items[0]?.snippet).toBeNull()

    const requesterView = await ctx.app.knowledge.search.execute(requester.actor, {
      status: 'draft',
    })
    expect(requesterView.items.map((h) => h.article.title)).toEqual(['Article 3', 'Article 1'])
  })

  it('ranks text matches, weights title hits higher and marks the snippet', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    await createArticle(ctx, owner.actor, {
      title: 'Unrelated heading',
      body: 'A refund is possible in some cases.',
      status: 'published',
    })
    await createArticle(ctx, owner.actor, {
      title: 'Refund policy',
      body: 'Our billing rules.',
      status: 'published',
    })
    await createArticle(ctx, owner.actor, {
      title: 'Shipping',
      body: 'Parcels ship daily.',
      status: 'published',
    })

    const result = await ctx.app.knowledge.search.execute(owner.actor, { q: 'refund' })

    expect(result.nextCursor).toBeNull()
    expect(result.items.map((h) => h.article.title)).toEqual(['Refund policy', 'Unrelated heading'])
    expect(result.items[1]?.snippet).toContain('<mark>refund</mark>')
  })

  it('escapes article text in snippets so only mark tags are HTML', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    await createArticle(ctx, owner.actor, {
      title: 'Script',
      body: 'Refund <script>alert(1)</script> & more',
      status: 'published',
    })

    const [hit] = (await ctx.app.knowledge.search.execute(owner.actor, { q: 'refund' })).items
    expect(hit?.snippet).toContain('&lt;script&gt;')
    expect(hit?.snippet).not.toContain('<script>')
  })

  it('filters by tag and returns only published articles to the grounding search', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    await createArticle(ctx, owner.actor, {
      title: 'Billing live',
      tags: ['billing'],
      status: 'published',
    })
    await createArticle(ctx, owner.actor, { title: 'Billing draft', tags: ['billing'] })
    await createArticle(ctx, owner.actor, { title: 'SSO live', tags: ['sso'], status: 'published' })

    const billing = await ctx.app.knowledge.search.execute(owner.actor, { tag: 'Billing' })
    expect(billing.items.map((h) => h.article.title)).toEqual(['Billing draft', 'Billing live'])

    const grounding = await ctx.app.knowledge.groundingSearch.searchPublished(
      owner.actor.organizationId,
      'billing',
      5,
    )
    expect(grounding.map((h) => h.article.title)).toEqual(['Billing live'])
    expect(
      await ctx.app.knowledge.groundingSearch.searchPublished(owner.actor.organizationId, '   ', 5),
    ).toEqual([])
  })

  it('reports an unknown article id as not found', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    const missing = asArticleId('00000000-0000-4000-8000-999999999999') as ArticleId
    await expect(ctx.app.knowledge.get.execute(owner.actor, missing)).rejects.toMatchObject({
      kind: 'not_found',
    })
  })
})
