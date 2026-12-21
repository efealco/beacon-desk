import { describe, expect, it } from 'vitest'
import { asArticleId, asOrganizationId, asUserId } from '../shared/ids'
import type { Actor } from '../identity/actor'
import { draftArticle, publishArticle } from './article'
import { canReadArticle } from './article-policy'

const now = new Date('2026-01-01T10:00:00Z')
const org = asOrganizationId('org-1')

const draft = draftArticle(
  {
    id: asArticleId('a-1'),
    organizationId: org,
    authorId: asUserId('user-ada'),
    title: 'Draft article',
    body: 'Work in progress.',
  },
  now,
)
const published = publishArticle(draft, now)

const actorWith = (role: Actor['role'], organizationId = org): Actor => ({
  userId: asUserId(`user-${role}`),
  organizationId,
  role,
})

describe('canReadArticle', () => {
  it('lets staff read drafts and published articles in their organization', () => {
    for (const role of ['owner', 'admin', 'agent'] as const) {
      expect(canReadArticle(actorWith(role), draft)).toBe(true)
      expect(canReadArticle(actorWith(role), published)).toBe(true)
    }
  })

  it('lets requesters read published articles only', () => {
    expect(canReadArticle(actorWith('requester'), draft)).toBe(false)
    expect(canReadArticle(actorWith('requester'), published)).toBe(true)
  })

  it('never reveals articles from another organization', () => {
    const other = actorWith('owner', asOrganizationId('org-2'))
    expect(canReadArticle(other, published)).toBe(false)
  })
})
