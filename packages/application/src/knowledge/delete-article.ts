import { assertCan, notFound, type Actor, type ArticleId } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export class DeleteArticle {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, id: ArticleId): Promise<void> {
    assertCan(actor, 'knowledge:manage')
    await this.deps.uow.run(async (repos) => {
      const current = await repos.knowledge.findById(actor.organizationId, id)
      if (!current) throw notFound('article', id)
      await repos.knowledge.delete(actor.organizationId, id)
    })
    this.deps.events.publish({
      type: 'article.deleted',
      organizationId: actor.organizationId,
      actorId: actor.userId,
      articleId: id,
      occurredAt: this.deps.clock.now(),
    })
  }
}
