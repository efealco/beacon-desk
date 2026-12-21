import {
  assertCan,
  editArticle,
  notFound,
  publishArticle,
  unpublishArticle,
  type Actor,
  type ArticleId,
  type ArticleStatus,
  type KnowledgeArticle,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export interface UpdateArticleInput {
  readonly id: ArticleId
  readonly title?: string
  readonly body?: string
  readonly tags?: readonly string[]
  readonly status?: ArticleStatus
}

/** Title, body, tags and status in one atomic change. */
export class UpdateArticle {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: UpdateArticleInput): Promise<KnowledgeArticle> {
    assertCan(actor, 'knowledge:manage')
    const now = this.deps.clock.now()

    const { before, after } = await this.deps.uow.run(async (repos) => {
      const current = await repos.knowledge.findById(actor.organizationId, input.id)
      if (!current) throw notFound('article', input.id)

      let next = editArticle(
        current,
        {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.body !== undefined ? { body: input.body } : {}),
          ...(input.tags !== undefined ? { tags: input.tags } : {}),
        },
        now,
      )
      if (input.status === 'published') next = publishArticle(next, now)
      if (input.status === 'draft') next = unpublishArticle(next, now)

      if (next !== current) await repos.knowledge.update(next)
      return { before: current, after: next }
    })

    if (after === before) return after
    this.deps.events.publish({
      type: 'article.updated',
      organizationId: after.organizationId,
      actorId: actor.userId,
      articleId: after.id,
      occurredAt: now,
    })
    if (before.status === 'draft' && after.status === 'published') {
      this.deps.events.publish({
        type: 'article.published',
        organizationId: after.organizationId,
        actorId: actor.userId,
        articleId: after.id,
        occurredAt: now,
      })
    }
    return after
  }
}
