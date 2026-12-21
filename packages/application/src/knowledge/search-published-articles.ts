import type { OrganizationId } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { clampPageSize } from '../shared/pagination'
import type { ArticleSearchHit, KnowledgeSearch } from './ports'

/**
 * Grounding search for the AI drafting assistant. It takes an organization id rather
 * than an actor because the AI acts on behalf of a staff member's request, and it only
 * ever returns published articles.
 */
export class SearchPublishedArticles implements KnowledgeSearch {
  constructor(private readonly deps: ApplicationDependencies) {}

  async searchPublished(
    organizationId: OrganizationId,
    text: string,
    limit: number,
  ): Promise<readonly ArticleSearchHit[]> {
    const query = text.trim()
    if (!query) return []
    return this.deps.uow.run((repos) =>
      repos.knowledge.search({
        organizationId,
        text: query,
        status: 'published',
        limit: clampPageSize(limit),
      }),
    )
  }
}
