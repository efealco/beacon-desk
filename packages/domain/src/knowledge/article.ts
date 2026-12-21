import { validationError } from '../shared/errors'
import type { ArticleId, OrganizationId, UserId } from '../shared/ids'
import { requireText } from '../shared/text'

export const ARTICLE_STATUSES = ['draft', 'published'] as const
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number]

export const ARTICLE_TITLE = { min: 3, max: 200 } as const
export const ARTICLE_BODY = { min: 1, max: 50_000 } as const
export const ARTICLE_TAGS = { maxCount: 10, minLength: 1, maxLength: 32 } as const

/** Lowercase words joined by single hyphens, e.g. `sso` or `csv-export`. */
const TAG_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * A knowledge-base article. Staff write articles in Markdown; only published ones reach
 * requesters and the AI drafting assistant. Immutable, like every domain entity.
 */
export interface KnowledgeArticle {
  readonly id: ArticleId
  readonly organizationId: OrganizationId
  readonly title: string
  readonly body: string
  readonly status: ArticleStatus
  readonly tags: readonly string[]
  readonly authorId: UserId
  readonly createdAt: Date
  readonly updatedAt: Date
  readonly publishedAt: Date | null
}

export interface DraftArticleInput {
  readonly id: ArticleId
  readonly organizationId: OrganizationId
  readonly authorId: UserId
  readonly title: string
  readonly body: string
  readonly tags?: readonly string[]
}

/** The fields a staff member may change. Status moves through publish/unpublish instead. */
export interface ArticleChanges {
  readonly title?: string
  readonly body?: string
  readonly tags?: readonly string[]
}

const requireTitle = (title: string): string =>
  requireText(title, { field: 'title', code: 'knowledge.invalid_title', ...ARTICLE_TITLE })

const requireBody = (body: string): string =>
  requireText(body, { field: 'body', code: 'knowledge.invalid_body', ...ARTICLE_BODY })

/**
 * Trims and lowercases tags, rejects anything that is not a slug, and removes duplicates
 * while keeping the first occurrence's position.
 */
export function normalizeTags(tags: readonly string[]): readonly string[] {
  const normalized: string[] = []
  for (const raw of tags) {
    const tag = raw.trim().toLowerCase()
    const { minLength, maxLength } = ARTICLE_TAGS
    if (tag.length < minLength || tag.length > maxLength || !TAG_SLUG.test(tag)) {
      throw validationError('knowledge.invalid_tag', `Tag "${raw}" must be a lowercase slug.`, {
        tag: raw,
      })
    }
    if (!normalized.includes(tag)) normalized.push(tag)
  }
  if (normalized.length > ARTICLE_TAGS.maxCount) {
    throw validationError(
      'knowledge.too_many_tags',
      `An article can have at most ${ARTICLE_TAGS.maxCount} tags.`,
      { max: ARTICLE_TAGS.maxCount },
    )
  }
  return normalized
}

/** Factory: the only way to create a valid new article. New articles start as drafts. */
export function draftArticle(input: DraftArticleInput, now: Date): KnowledgeArticle {
  return {
    id: input.id,
    organizationId: input.organizationId,
    title: requireTitle(input.title),
    body: requireBody(input.body),
    status: 'draft',
    tags: normalizeTags(input.tags ?? []),
    authorId: input.authorId,
    createdAt: now,
    updatedAt: now,
    publishedAt: null,
  }
}

/** Applies title, body and tag changes. Absent fields are left as they are. */
export function editArticle(
  article: KnowledgeArticle,
  changes: ArticleChanges,
  now: Date,
): KnowledgeArticle {
  if (Object.keys(changes).length === 0) return article
  return {
    ...article,
    title: changes.title === undefined ? article.title : requireTitle(changes.title),
    body: changes.body === undefined ? article.body : requireBody(changes.body),
    tags: changes.tags === undefined ? article.tags : normalizeTags(changes.tags),
    updatedAt: now,
  }
}

/** Idempotent: publishing a published article returns it unchanged. */
export function publishArticle(article: KnowledgeArticle, now: Date): KnowledgeArticle {
  if (article.status === 'published') return article
  return { ...article, status: 'published', publishedAt: now, updatedAt: now }
}

/** Idempotent: unpublishing a draft returns it unchanged. */
export function unpublishArticle(article: KnowledgeArticle, now: Date): KnowledgeArticle {
  if (article.status === 'draft') return article
  return { ...article, status: 'draft', publishedAt: null, updatedAt: now }
}
