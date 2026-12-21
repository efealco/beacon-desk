import { createRoute, z } from '@hono/zod-openapi'
import { ARTICLE_BODY, ARTICLE_STATUSES, ARTICLE_TAGS, ARTICLE_TITLE } from '@beacon/domain'
import { bearerAuth, errorResponses, IsoDateTime, json, pageOf, Uuid } from './common'

export const ArticleStatusSchema = z.enum(ARTICLE_STATUSES).openapi('ArticleStatus')

export const ArticleSchema = z
  .object({
    id: Uuid,
    title: z.string(),
    body: z.string().openapi({ description: 'Markdown.' }),
    status: ArticleStatusSchema,
    tags: z.array(z.string()),
    authorId: Uuid,
    createdAt: IsoDateTime,
    updatedAt: IsoDateTime,
    publishedAt: IsoDateTime.nullable(),
  })
  .openapi('Article')

/**
 * An article in a result list. `snippet` and `rank` are set only for `q` searches. The
 * snippet is HTML that contains nothing but `<mark>` and `</mark>`: render it as text
 * and turn those two tags into highlights. Never insert it as raw HTML.
 */
export const ArticleHitSchema = ArticleSchema.extend({
  snippet: z.string().nullable().openapi({
    description: 'Highlighted excerpt. Only <mark> tags are markup; all else is escaped.',
  }),
  rank: z.number().nullable().openapi({ description: 'Relevance; higher is better. Search only.' }),
}).openapi('ArticleHit')

export const ArticlePageSchema = pageOf(ArticleHitSchema).openapi('ArticlePage')

const TitleSchema = z.string().min(ARTICLE_TITLE.min).max(ARTICLE_TITLE.max)
const BodySchema = z.string().min(ARTICLE_BODY.min).max(ARTICLE_BODY.max)
const TagsSchema = z
  .array(z.string().min(ARTICLE_TAGS.minLength).max(ARTICLE_TAGS.maxLength))
  .max(ARTICLE_TAGS.maxCount)
  .openapi({ description: 'Lowercase slugs. Duplicates are removed.' })

export const CreateArticleBodySchema = z
  .object({
    title: TitleSchema.openapi({ example: 'Refund policy' }),
    body: BodySchema,
    tags: TagsSchema.optional(),
    status: ArticleStatusSchema.optional().openapi({ description: 'Defaults to draft.' }),
  })
  .openapi('CreateArticleBody')

export const UpdateArticleBodySchema = z
  .object({
    title: TitleSchema.optional(),
    body: BodySchema.optional(),
    tags: TagsSchema.optional(),
    status: ArticleStatusSchema.optional().openapi({
      description: 'Publish or unpublish. Omit to keep the current status.',
    }),
  })
  .openapi('UpdateArticleBody')

export const ListArticlesQuerySchema = z.object({
  q: z.string().max(200).optional().openapi({ description: 'Full-text query. Ranks results.' }),
  status: ArticleStatusSchema.optional().openapi({
    description: 'Staff only. Requesters always see published articles.',
  }),
  tag: z.string().max(ARTICLE_TAGS.maxLength).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  cursor: z.string().max(512).optional().openapi({ description: 'Ignored when q is set.' }),
})

const ArticleIdParams = z.object({ id: Uuid })

export const listArticlesRoute = createRoute({
  method: 'get',
  path: '/knowledge/articles',
  tags: ['Knowledge'],
  summary: 'Search or list articles. Ranked when q is set, otherwise newest first.',
  security: bearerAuth,
  request: { query: ListArticlesQuerySchema },
  responses: {
    200: json(ArticlePageSchema, 'A page of articles'),
    401: errorResponses[401],
    422: errorResponses[422],
  },
})

export const getArticleRoute = createRoute({
  method: 'get',
  path: '/knowledge/articles/{id}',
  tags: ['Knowledge'],
  summary: 'Get one article. Requesters get published articles only.',
  security: bearerAuth,
  request: { params: ArticleIdParams },
  responses: {
    200: json(ArticleSchema, 'The article'),
    401: errorResponses[401],
    404: errorResponses[404],
  },
})

export const createArticleRoute = createRoute({
  method: 'post',
  path: '/knowledge/articles',
  tags: ['Knowledge'],
  summary: 'Create an article (owners and admins)',
  security: bearerAuth,
  request: {
    body: { content: { 'application/json': { schema: CreateArticleBodySchema } }, required: true },
  },
  responses: {
    201: json(ArticleSchema, 'Created'),
    401: errorResponses[401],
    403: errorResponses[403],
    422: errorResponses[422],
  },
})

export const updateArticleRoute = createRoute({
  method: 'patch',
  path: '/knowledge/articles/{id}',
  tags: ['Knowledge'],
  summary: 'Update title, body, tags and/or status (owners and admins)',
  security: bearerAuth,
  request: {
    params: ArticleIdParams,
    body: { content: { 'application/json': { schema: UpdateArticleBodySchema } }, required: true },
  },
  responses: {
    200: json(ArticleSchema, 'The updated article'),
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    422: errorResponses[422],
  },
})

export const deleteArticleRoute = createRoute({
  method: 'delete',
  path: '/knowledge/articles/{id}',
  tags: ['Knowledge'],
  summary: 'Delete an article (owners and admins)',
  security: bearerAuth,
  request: { params: ArticleIdParams },
  responses: {
    204: { description: 'Deleted' },
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
  },
})
