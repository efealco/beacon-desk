import type { ArticleId, ArticleStatus, KnowledgeArticle, OrganizationId } from '@beacon/domain'
import type { CursorPosition, Page } from '../shared/pagination'

export interface ArticleListQuery {
  readonly organizationId: OrganizationId
  readonly status?: ArticleStatus
  readonly tag?: string
  readonly after?: CursorPosition
  readonly limit: number
}

export interface ArticleSearchQuery {
  readonly organizationId: OrganizationId
  /** Raw user text, interpreted with `websearch_to_tsquery` semantics by the adapter. */
  readonly text: string
  readonly status?: ArticleStatus
  readonly tag?: string
  readonly limit: number
}

/** A ranked search result. `snippet` is HTML containing only `<mark>` tags; render it as text with marks. */
export interface ArticleSearchHit {
  readonly article: KnowledgeArticle
  readonly snippet: string
  readonly rank: number
}

/** A hit in a result list. Listings have no snippet or rank. */
export interface ArticleHit {
  readonly article: KnowledgeArticle
  readonly snippet: string | null
  readonly rank: number | null
}

export interface KnowledgeArticleRepository {
  findById(organizationId: OrganizationId, id: ArticleId): Promise<KnowledgeArticle | null>
  /** Newest first, keyset-paged. Every query is scoped to one organization. */
  list(query: ArticleListQuery): Promise<Page<KnowledgeArticle>>
  /** Best match first. Tie-break: newest first. Only articles that match the text. */
  search(query: ArticleSearchQuery): Promise<readonly ArticleSearchHit[]>
  insert(article: KnowledgeArticle): Promise<void>
  update(article: KnowledgeArticle): Promise<void>
  delete(organizationId: OrganizationId, id: ArticleId): Promise<void>
}

/**
 * Narrow, read-only port for grounding AI replies in the knowledge base. Only published
 * articles are returned, so drafts never reach a customer-facing answer.
 */
export interface KnowledgeSearch {
  searchPublished(
    organizationId: OrganizationId,
    text: string,
    limit: number,
  ): Promise<readonly ArticleSearchHit[]>
}
