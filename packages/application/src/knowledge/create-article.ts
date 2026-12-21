import {
  asArticleId,
  assertCan,
  draftArticle,
  publishArticle,
  type Actor,
  type ArticleStatus,
  type KnowledgeArticle,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'

export interface CreateArticleInput {
  readonly title: string
  readonly body: string
  readonly tags?: readonly string[]
  /** Defaults to `draft`. */
  readonly status?: ArticleStatus
}

export class CreateArticle {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: CreateArticleInput): Promise<KnowledgeArticle> {
    assertCan(actor, 'knowledge:manage')
    const now = this.deps.clock.now()
    const draft = draftArticle(
      {
        id: asArticleId(this.deps.ids.next()),
        organizationId: actor.organizationId,
        authorId: actor.userId,
        title: input.title,
        body: input.body,
        ...(input.tags ? { tags: input.tags } : {}),
      },
      now,
    )
    const article = input.status === 'published' ? publishArticle(draft, now) : draft

    await this.deps.uow.run((repos) => repos.knowledge.insert(article))

    if (article.status === 'published') {
      this.deps.events.publish({
        type: 'article.published',
        organizationId: article.organizationId,
        actorId: actor.userId,
        articleId: article.id,
        occurredAt: now,
      })
    }
    return article
  }
}
