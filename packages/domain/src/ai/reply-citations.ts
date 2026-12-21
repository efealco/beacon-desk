import type { ArticleId } from '../shared/ids'
import type { ReplyCitation } from './ai-suggestion'

/** An article the model was given as grounding. Only these may be cited. */
export interface GroundingArticle {
  readonly articleId: ArticleId
  readonly title: string
}

/**
 * Keeps only citations that point at a provided article, and replaces the model's title
 * with the stored one. Unknown or repeated ids are dropped, so a model cannot cite an
 * article it was not shown or invent a title for one.
 */
export function keepGroundedCitations(
  claimed: readonly { readonly articleId: string }[],
  grounding: readonly GroundingArticle[],
): ReplyCitation[] {
  const seen = new Set<string>()
  const citations: ReplyCitation[] = []
  for (const { articleId } of claimed) {
    const source = grounding.find((article) => article.articleId === articleId)
    if (!source || seen.has(articleId)) continue
    seen.add(articleId)
    citations.push({ articleId: source.articleId, title: source.title })
  }
  return citations
}
