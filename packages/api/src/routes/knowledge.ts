import {
  createArticleRoute,
  deleteArticleRoute,
  getArticleRoute,
  listArticlesRoute,
  updateArticleRoute,
} from '@beacon/contracts'
import { asArticleId } from '@beacon/domain'
import { requireActor } from '../middleware/authenticate'
import { presentArticle, presentArticleHit } from '../presenters/knowledge'
import { createRouter } from '../router'

/** Thin handlers: validate (contracts) -> call one use case -> present. No business logic. */
export const knowledgeRoutes = createRouter()
  .openapi(listArticlesRoute, async (c) => {
    const result = await c.var.application.knowledge.search.execute(
      requireActor(c),
      c.req.valid('query'),
    )
    return c.json(
      { items: result.items.map(presentArticleHit), nextCursor: result.nextCursor },
      200,
    )
  })
  .openapi(getArticleRoute, async (c) => {
    const article = await c.var.application.knowledge.get.execute(
      requireActor(c),
      asArticleId(c.req.valid('param').id),
    )
    return c.json(presentArticle(article), 200)
  })
  .openapi(createArticleRoute, async (c) => {
    const article = await c.var.application.knowledge.create.execute(
      requireActor(c),
      c.req.valid('json'),
    )
    return c.json(presentArticle(article), 201)
  })
  .openapi(updateArticleRoute, async (c) => {
    const article = await c.var.application.knowledge.update.execute(requireActor(c), {
      id: asArticleId(c.req.valid('param').id),
      ...c.req.valid('json'),
    })
    return c.json(presentArticle(article), 200)
  })
  .openapi(deleteArticleRoute, async (c) => {
    await c.var.application.knowledge.delete.execute(
      requireActor(c),
      asArticleId(c.req.valid('param').id),
    )
    return c.body(null, 204)
  })
