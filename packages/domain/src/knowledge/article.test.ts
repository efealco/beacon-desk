import { describe, expect, it } from 'vitest'
import { asArticleId, asOrganizationId, asUserId } from '../shared/ids'
import { AppError } from '../shared/errors'
import {
  draftArticle,
  editArticle,
  normalizeTags,
  publishArticle,
  unpublishArticle,
  type DraftArticleInput,
} from './article'

const now = new Date('2026-01-01T10:00:00Z')
const later = new Date('2026-01-01T11:00:00Z')

const input: DraftArticleInput = {
  id: asArticleId('a-1'),
  organizationId: asOrganizationId('org-1'),
  authorId: asUserId('user-ada'),
  title: '  Refund policy  ',
  body: 'Refunds are issued within 14 days.',
  tags: ['Billing', 'refund'],
}

const article = draftArticle(input, now)

const expectValidation = (fn: () => unknown, code: string) => {
  expect(fn).toThrowError(expect.objectContaining({ kind: 'validation', code }))
  expect(fn).toThrow(AppError)
}

describe('draftArticle', () => {
  it('creates an unpublished article with trimmed title and normalized tags', () => {
    expect(article).toMatchObject({
      title: 'Refund policy',
      status: 'draft',
      tags: ['billing', 'refund'],
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    })
  })

  it('rejects a title that is too short or too long', () => {
    const shortTitle = { ...input, title: 'ab' }
    const longTitle = { ...input, title: 'x'.repeat(201) }
    expectValidation(() => draftArticle(shortTitle, now), 'knowledge.invalid_title')
    expectValidation(() => draftArticle(longTitle, now), 'knowledge.invalid_title')
  })

  it('rejects an empty body', () => {
    expectValidation(() => draftArticle({ ...input, body: '   ' }, now), 'knowledge.invalid_body')
  })
})

describe('normalizeTags', () => {
  it('lowercases, trims and removes duplicates, keeping first positions', () => {
    expect(normalizeTags([' SSO ', 'billing', 'sso', 'csv-export'])).toEqual([
      'sso',
      'billing',
      'csv-export',
    ])
  })

  it('accepts no tags at all', () => {
    expect(normalizeTags([])).toEqual([])
  })

  it('rejects values that are not slugs', () => {
    for (const tag of ['has space', 'under_score', '-leading', 'trailing-', 'a--b', '']) {
      expectValidation(() => normalizeTags([tag]), 'knowledge.invalid_tag')
    }
  })

  it('rejects tags longer than 32 characters', () => {
    expectValidation(() => normalizeTags(['a'.repeat(33)]), 'knowledge.invalid_tag')
  })

  it('allows at most 10 distinct tags', () => {
    const ten = Array.from({ length: 10 }, (_, i) => `tag-${i}`)
    expect(normalizeTags(ten)).toHaveLength(10)
    expectValidation(() => normalizeTags([...ten, 'eleventh']), 'knowledge.too_many_tags')
  })
})

describe('editArticle', () => {
  it('changes only the given fields and bumps updatedAt', () => {
    const edited = editArticle(article, { title: 'Refunds and credits' }, later)
    expect(edited).toMatchObject({
      title: 'Refunds and credits',
      body: article.body,
      tags: article.tags,
      updatedAt: later,
      createdAt: now,
    })
  })

  it('returns the same article when there is nothing to change', () => {
    expect(editArticle(article, {}, later)).toBe(article)
  })

  it('validates the new values', () => {
    expectValidation(() => editArticle(article, { body: '' }, later), 'knowledge.invalid_body')
    expectValidation(
      () => editArticle(article, { tags: ['Bad Tag'] }, later),
      'knowledge.invalid_tag',
    )
  })
})

describe('publishing', () => {
  it('publishes a draft and stamps publishedAt', () => {
    expect(publishArticle(article, later)).toMatchObject({
      status: 'published',
      publishedAt: later,
      updatedAt: later,
    })
  })

  it('keeps an already published article unchanged', () => {
    const published = publishArticle(article, later)
    expect(publishArticle(published, new Date('2026-02-01T00:00:00Z'))).toBe(published)
  })

  it('unpublishes back to a draft and clears publishedAt', () => {
    const published = publishArticle(article, later)
    expect(unpublishArticle(published, later)).toMatchObject({ status: 'draft', publishedAt: null })
  })

  it('leaves a draft unchanged when unpublishing', () => {
    expect(unpublishArticle(article, later)).toBe(article)
  })
})
