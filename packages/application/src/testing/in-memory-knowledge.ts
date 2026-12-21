import { escapeHtml } from '../knowledge/snippet'
import type { KnowledgeArticle } from '@beacon/domain'
import type { ArticleSearchHit, KnowledgeArticleRepository } from '../knowledge/ports'
import { toPage, type CursorPosition } from '../shared/pagination'

/**
 * Test-only stand-in for the PostgreSQL search. It is deliberately simple: case-insensitive
 * whole-word matching, a title hit weighs 2 and a body or tag hit weighs 1. Real ranking,
 * stemming and websearch syntax are covered by the PGlite contract tests in packages/db.
 */
const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

const newestFirst = (a: KnowledgeArticle, b: KnowledgeArticle) =>
  b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id)

/** True when `row` sorts strictly after the cursor in newest-first order. */
const isPastCursor = (row: KnowledgeArticle, cursor: CursorPosition) =>
  row.createdAt.getTime() < cursor.createdAt.getTime() ||
  (row.createdAt.getTime() === cursor.createdAt.getTime() && row.id < cursor.id)

function rankOf(article: KnowledgeArticle, terms: readonly string[]): number {
  const titleWords = new Set(words(article.title))
  const otherWords = new Set([...words(article.body), ...article.tags])
  return terms.reduce(
    (sum, term) => sum + (titleWords.has(term) ? 2 : otherWords.has(term) ? 1 : 0),
    0,
  )
}

/** Up to 30 words starting a little before the first match, with matches wrapped in marks. */
function snippetOf(body: string, terms: readonly string[]): string {
  const tokens = body.split(/\s+/).filter(Boolean)
  const isMatch = (token: string) => terms.includes(words(token)[0] ?? '')
  const first = Math.max(tokens.findIndex(isMatch), 0)
  const start = Math.max(first - 5, 0)
  return tokens
    .slice(start, start + 30)
    .map((token) => (isMatch(token) ? `<mark>${escapeHtml(token)}</mark>` : escapeHtml(token)))
    .join(' ')
}

export function inMemoryKnowledgeRepository(
  table: Map<string, KnowledgeArticle>,
): KnowledgeArticleRepository {
  const rows = () => [...table.values()]
  return {
    findById: async (organizationId, id) => {
      const article = table.get(id)
      return article?.organizationId === organizationId ? article : null
    },
    list: async (q) => {
      const sorted = rows()
        .filter((a) => a.organizationId === q.organizationId)
        .filter((a) => !q.status || a.status === q.status)
        .filter((a) => !q.tag || a.tags.includes(q.tag))
        .sort(newestFirst)
        .filter((a) => !q.after || isPastCursor(a, q.after))
      return toPage(sorted.slice(0, q.limit + 1), q.limit)
    },
    search: async (q) => {
      const terms = [...new Set(words(q.text))]
      const hits: ArticleSearchHit[] = rows()
        .filter((a) => a.organizationId === q.organizationId)
        .filter((a) => !q.status || a.status === q.status)
        .filter((a) => !q.tag || a.tags.includes(q.tag))
        .map((article) => ({ article, rank: rankOf(article, terms) }))
        .filter((hit) => hit.rank > 0)
        .sort((a, b) => b.rank - a.rank || newestFirst(a.article, b.article))
        .slice(0, q.limit)
        .map(({ article, rank }) => ({
          article,
          rank,
          snippet: snippetOf(article.body, terms),
        }))
      return hits
    },
    insert: async (article) => void table.set(article.id, article),
    update: async (article) => void table.set(article.id, article),
    delete: async (organizationId, id) => {
      if (table.get(id)?.organizationId === organizationId) table.delete(id)
    },
  }
}
