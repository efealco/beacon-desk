import { and, desc, eq, lt, or, sql, type SQL } from 'drizzle-orm'
import {
  asArticleId,
  asOrganizationId,
  asUserId,
  type ArticleId,
  type KnowledgeArticle,
  type OrganizationId,
} from '@beacon/domain'
import {
  sanitizeSnippet,
  toPage,
  type ArticleListQuery,
  type ArticleSearchHit,
  type ArticleSearchQuery,
  type KnowledgeArticleRepository,
} from '@beacon/application'
import type { Database } from '../database'
import { knowledgeArticles } from '../schema'

type ArticleRow = Omit<typeof knowledgeArticles.$inferSelect, 'searchVector'>

/** Every column except the generated search vector, which the app never reads back. */
const articleColumns = {
  id: knowledgeArticles.id,
  organizationId: knowledgeArticles.organizationId,
  title: knowledgeArticles.title,
  body: knowledgeArticles.body,
  status: knowledgeArticles.status,
  tags: knowledgeArticles.tags,
  authorId: knowledgeArticles.authorId,
  createdAt: knowledgeArticles.createdAt,
  updatedAt: knowledgeArticles.updatedAt,
  publishedAt: knowledgeArticles.publishedAt,
}

const toArticle = (row: ArticleRow): KnowledgeArticle => ({
  id: asArticleId(row.id),
  organizationId: asOrganizationId(row.organizationId),
  title: row.title,
  body: row.body,
  status: row.status,
  tags: row.tags,
  authorId: asUserId(row.authorId),
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  publishedAt: row.publishedAt,
})

/** `ts_headline` options: highlight with marks, about 30 words per snippet. */
const HEADLINE_OPTIONS = 'StartSel=<mark>, StopSel=</mark>, MaxWords=30, MinWords=10'

export class DrizzleKnowledgeArticleRepository implements KnowledgeArticleRepository {
  constructor(private readonly db: Database) {}

  async findById(organizationId: OrganizationId, id: ArticleId) {
    const [row] = await this.db
      .select(articleColumns)
      .from(knowledgeArticles)
      .where(
        and(eq(knowledgeArticles.organizationId, organizationId), eq(knowledgeArticles.id, id)),
      )
    return row ? toArticle(row) : null
  }

  async list(query: ArticleListQuery) {
    const filters: (SQL | undefined)[] = [
      eq(knowledgeArticles.organizationId, query.organizationId),
      query.status ? eq(knowledgeArticles.status, query.status) : undefined,
      query.tag ? sql`${query.tag} = any(${knowledgeArticles.tags})` : undefined,
      query.after
        ? or(
            lt(knowledgeArticles.createdAt, query.after.createdAt),
            and(
              eq(knowledgeArticles.createdAt, query.after.createdAt),
              lt(knowledgeArticles.id, query.after.id),
            ),
          )
        : undefined,
    ]
    const rows = await this.db
      .select(articleColumns)
      .from(knowledgeArticles)
      .where(and(...filters))
      .orderBy(desc(knowledgeArticles.createdAt), desc(knowledgeArticles.id))
      .limit(query.limit + 1)
    return toPage(rows.map(toArticle), query.limit)
  }

  /**
   * websearch syntax (quotes, OR, -exclude) and English stemming come from Postgres.
   * Snippets are sanitized here so that callers only ever receive `<mark>` as markup.
   */
  async search(query: ArticleSearchQuery): Promise<readonly ArticleSearchHit[]> {
    const tsquery = sql`websearch_to_tsquery('english', ${query.text})`
    const rank = sql<number>`ts_rank(${knowledgeArticles.searchVector}, ${tsquery})::float8`
    const headline = sql<string>`ts_headline('english', ${knowledgeArticles.body}, ${tsquery}, ${HEADLINE_OPTIONS})`
    const filters: (SQL | undefined)[] = [
      eq(knowledgeArticles.organizationId, query.organizationId),
      sql`${knowledgeArticles.searchVector} @@ ${tsquery}`,
      query.status ? eq(knowledgeArticles.status, query.status) : undefined,
      query.tag ? sql`${query.tag} = any(${knowledgeArticles.tags})` : undefined,
    ]
    const rows = await this.db
      .select({ ...articleColumns, rank, snippet: headline })
      .from(knowledgeArticles)
      .where(and(...filters))
      .orderBy(desc(rank), desc(knowledgeArticles.createdAt), desc(knowledgeArticles.id))
      .limit(query.limit)
    return rows.map((row) => ({
      article: toArticle(row),
      rank: row.rank,
      snippet: sanitizeSnippet(row.snippet),
    }))
  }

  async insert(article: KnowledgeArticle) {
    await this.db.insert(knowledgeArticles).values({ ...article, tags: [...article.tags] })
  }

  async update(article: KnowledgeArticle) {
    const { id, organizationId, ...changes } = article
    await this.db
      .update(knowledgeArticles)
      .set({ ...changes, tags: [...changes.tags] })
      .where(
        and(eq(knowledgeArticles.organizationId, organizationId), eq(knowledgeArticles.id, id)),
      )
  }

  async delete(organizationId: OrganizationId, id: ArticleId) {
    await this.db
      .delete(knowledgeArticles)
      .where(
        and(eq(knowledgeArticles.organizationId, organizationId), eq(knowledgeArticles.id, id)),
      )
  }
}
