import { assertCan, isStaff, type Actor, type ArticleStatus } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { clampPageSize, decodeCursor } from '../shared/pagination'
import type { ArticleHit } from './ports'

export interface SearchArticlesInput {
  /** Full-text query. When present, results are ranked and the cursor is ignored. */
  readonly q?: string
  readonly status?: ArticleStatus
  readonly tag?: string
  readonly limit?: number
  readonly cursor?: string
}

export interface SearchArticlesResult {
  readonly items: readonly ArticleHit[]
  readonly nextCursor: string | null
}

export class SearchArticles {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: SearchArticlesInput = {}): Promise<SearchArticlesResult> {
    assertCan(actor, 'knowledge:read')
    // Requesters only ever see published articles, whatever filter they ask for.
    const status = isStaff(actor.role) ? input.status : 'published'
    const tag = input.tag?.trim().toLowerCase() || undefined
    const limit = clampPageSize(input.limit)
    const text = input.q?.trim()

    if (text) {
      const hits = await this.deps.uow.run((repos) =>
        repos.knowledge.search({ organizationId: actor.organizationId, text, status, tag, limit }),
      )
      return { items: hits, nextCursor: null }
    }

    const page = await this.deps.uow.run((repos) =>
      repos.knowledge.list({
        organizationId: actor.organizationId,
        status,
        tag,
        ...(input.cursor ? { after: decodeCursor(input.cursor) } : {}),
        limit,
      }),
    )
    return {
      items: page.items.map((article) => ({ article, snippet: null, rank: null })),
      nextCursor: page.nextCursor,
    }
  }
}
