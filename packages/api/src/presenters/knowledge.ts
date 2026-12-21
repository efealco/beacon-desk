import type { ArticleHit } from '@beacon/application'
import type { KnowledgeArticle } from '@beacon/domain'

/** Domain -> wire format for knowledge articles. Dates leave as ISO strings. */
export const presentArticle = (article: KnowledgeArticle) => ({
  id: article.id,
  title: article.title,
  body: article.body,
  status: article.status,
  tags: [...article.tags],
  authorId: article.authorId,
  createdAt: article.createdAt.toISOString(),
  updatedAt: article.updatedAt.toISOString(),
  publishedAt: article.publishedAt?.toISOString() ?? null,
})

export const presentArticleHit = (hit: ArticleHit) => ({
  ...presentArticle(hit.article),
  snippet: hit.snippet,
  rank: hit.rank,
})
