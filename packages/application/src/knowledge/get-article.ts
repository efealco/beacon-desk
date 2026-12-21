import {
  assertCan,
  canReadArticle,
  notFound,
  type Actor,
  type ArticleId,
  type KnowledgeArticle,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export class GetArticle {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, id: ArticleId): Promise<KnowledgeArticle> {
    assertCan(actor, 'knowledge:read')
    const article = await this.deps.uow.run((repos) =>
      repos.knowledge.findById(actor.organizationId, id),
    )
    // Drafts are "not found" for requesters, so their existence is not revealed.
    if (!article || !canReadArticle(actor, article)) throw notFound('article', id)
    return article
  }
}
