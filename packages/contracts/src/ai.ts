import { createRoute, z } from '@hono/zod-openapi'
import {
  AI_PROVIDERS,
  AI_SUGGESTION_KINDS,
  AI_SUGGESTION_STATUSES,
  TICKET_CATEGORIES,
  TICKET_MESSAGE_BODY,
  TICKET_PRIORITIES,
  TICKET_SENTIMENTS,
} from '@beacon/domain'
import { bearerAuth, errorResponses, IsoDateTime, json, ProblemSchema, Uuid } from './common'

export const AiSuggestionKindSchema = z.enum(AI_SUGGESTION_KINDS).openapi('AiSuggestionKind')
export const AiSuggestionStatusSchema = z.enum(AI_SUGGESTION_STATUSES).openapi('AiSuggestionStatus')
export const AiProviderSchema = z.enum(AI_PROVIDERS).openapi('AiProvider')

export const TriagePayloadSchema = z
  .object({
    category: z.enum(TICKET_CATEGORIES),
    suggestedPriority: z.enum(TICKET_PRIORITIES),
    sentiment: z.enum(TICKET_SENTIMENTS),
    summary: z.string(),
  })
  .openapi('TriagePayload')

export const ReplyPayloadSchema = z
  .object({
    body: z.string().openapi({ description: 'Draft text. Plain text; a human reviews it.' }),
    citations: z.array(z.object({ articleId: Uuid, title: z.string() })).openapi({
      description: 'Only published articles that were given to the model.',
    }),
  })
  .openapi('ReplyPayload')

export const FailedPayloadSchema = z
  .object({
    error: z.string().openapi({ example: 'ai.invalid_output' }),
    message: z.string(),
  })
  .openapi('FailedPayload')

/** A suggestion. `payload` matches `kind`, or `FailedPayload` when `status` is `failed`. */
export const AiSuggestionSchema = z
  .object({
    id: Uuid,
    ticketId: Uuid,
    kind: AiSuggestionKindSchema,
    status: AiSuggestionStatusSchema,
    provider: AiProviderSchema,
    payload: z.union([TriagePayloadSchema, ReplyPayloadSchema, FailedPayloadSchema]),
    createdAt: IsoDateTime,
    decidedAt: IsoDateTime.nullable(),
    decidedBy: Uuid.nullable(),
  })
  .openapi('AiSuggestion')

const KindUsageSchema = z.object({ calls: z.number().int(), estimatedCostUsd: z.number() })

export const AiUsageSummarySchema = z
  .object({
    calls: z.number().int(),
    inputTokens: z.number().int(),
    outputTokens: z.number().int(),
    estimatedCostUsd: z.number().openapi({ description: 'Estimate from list prices. Not a bill.' }),
    byKind: z.object({ triage: KindUsageSchema, reply: KindUsageSchema }),
  })
  .openapi('AiUsageSummary')

export const AiStatusSchema = z
  .object({
    provider: AiProviderSchema,
    model: z.string().openapi({ example: 'claude-opus-5-5' }),
  })
  .openapi('AiStatus')

export const AcceptSuggestionBodySchema = z
  .object({
    body: z
      .string()
      .min(TICKET_MESSAGE_BODY.min)
      .max(TICKET_MESSAGE_BODY.max)
      .optional()
      .openapi({ description: 'Reply drafts only: the edited text to post.' }),
  })
  .openapi('AcceptSuggestionBody')

const TicketIdParams = z.object({ id: Uuid })
const SuggestionIdParams = z.object({ id: Uuid })
const aiTags = ['AI']

/** The AI provider is down, rate limited or rejected the server's credentials. Retry later. */
const providerUnavailable = {
  description: 'The AI provider is unavailable or rejected the credentials',
  content: { 'application/problem+json': { schema: ProblemSchema } },
}

export const triageTicketRoute = createRoute({
  method: 'post',
  path: '/ai/tickets/{id}/triage',
  tags: aiTags,
  summary: 'Classify a ticket and store a pending triage suggestion (staff)',
  security: bearerAuth,
  request: { params: TicketIdParams },
  responses: {
    201: json(AiSuggestionSchema, 'The pending suggestion, or a failed one'),
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    422: errorResponses[422],
    503: providerUnavailable,
  },
})

export const draftReplyRoute = createRoute({
  method: 'post',
  path: '/ai/tickets/{id}/draft',
  tags: aiTags,
  summary: 'Draft a public reply grounded in published articles (staff)',
  security: bearerAuth,
  request: { params: TicketIdParams },
  responses: {
    201: json(AiSuggestionSchema, 'The pending draft, or a failed one'),
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    422: errorResponses[422],
    503: providerUnavailable,
  },
})

export const listSuggestionsRoute = createRoute({
  method: 'get',
  path: '/ai/tickets/{id}/suggestions',
  tags: aiTags,
  summary: "List a ticket's AI suggestions, newest first (staff)",
  security: bearerAuth,
  request: { params: TicketIdParams },
  responses: {
    200: json(z.object({ items: z.array(AiSuggestionSchema) }), 'Suggestions'),
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
  },
})

export const acceptSuggestionRoute = createRoute({
  method: 'post',
  path: '/ai/suggestions/{id}/accept',
  tags: aiTags,
  summary: 'Accept a suggestion: triage sets the priority, a reply is posted as a public message',
  security: bearerAuth,
  request: {
    params: SuggestionIdParams,
    body: {
      content: { 'application/json': { schema: AcceptSuggestionBodySchema } },
      required: false,
    },
  },
  responses: {
    200: json(AiSuggestionSchema, 'The accepted suggestion'),
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    409: errorResponses[409],
    422: errorResponses[422],
    503: providerUnavailable,
  },
})

export const rejectSuggestionRoute = createRoute({
  method: 'post',
  path: '/ai/suggestions/{id}/reject',
  tags: aiTags,
  summary: 'Reject a suggestion. Nothing else changes.',
  security: bearerAuth,
  request: { params: SuggestionIdParams },
  responses: {
    200: json(AiSuggestionSchema, 'The rejected suggestion'),
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    409: errorResponses[409],
  },
})

export const aiUsageRoute = createRoute({
  method: 'get',
  path: '/ai/usage',
  tags: aiTags,
  summary: 'AI calls and estimated spend for the organization (owners and admins)',
  security: bearerAuth,
  responses: {
    200: json(AiUsageSummarySchema, 'Usage totals'),
    401: errorResponses[401],
    403: errorResponses[403],
  },
})

export const aiStatusRoute = createRoute({
  method: 'get',
  path: '/ai/status',
  tags: aiTags,
  summary: 'Which AI provider answers right now. Never returns a key.',
  security: bearerAuth,
  responses: {
    200: json(AiStatusSchema, 'The active provider'),
    401: errorResponses[401],
  },
})
