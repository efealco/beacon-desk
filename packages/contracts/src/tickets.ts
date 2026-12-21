import { createRoute, z } from '@hono/zod-openapi'
import {
  TICKET_DESCRIPTION,
  TICKET_MESSAGE_BODY,
  TICKET_MESSAGE_VISIBILITIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_SUBJECT,
} from '@beacon/domain'
import { bearerAuth, errorResponses, IsoDateTime, json, pageOf, Uuid } from './common'
import { TicketSlaSchema } from './sla'

export const TicketStatusSchema = z.enum(TICKET_STATUSES).openapi('TicketStatus')
export const TicketPrioritySchema = z.enum(TICKET_PRIORITIES).openapi('TicketPriority')
export const TicketMessageVisibilitySchema = z
  .enum(TICKET_MESSAGE_VISIBILITIES)
  .openapi('TicketMessageVisibility')

export const TicketSchema = z
  .object({
    id: Uuid,
    subject: z.string(),
    description: z.string(),
    status: TicketStatusSchema,
    priority: TicketPrioritySchema,
    requesterId: Uuid,
    assigneeId: Uuid.nullable(),
    firstResponseAt: IsoDateTime.nullable(),
    resolvedAt: IsoDateTime.nullable(),
    createdAt: IsoDateTime,
    updatedAt: IsoDateTime,
    sla: TicketSlaSchema,
  })
  .openapi('Ticket')

export const TicketPageSchema = pageOf(TicketSchema).openapi('TicketPage')

export const CreateTicketBodySchema = z
  .object({
    subject: z
      .string()
      .min(TICKET_SUBJECT.min)
      .max(TICKET_SUBJECT.max)
      .openapi({ example: 'Cannot log in' }),
    description: z.string().min(TICKET_DESCRIPTION.min).max(TICKET_DESCRIPTION.max),
    priority: TicketPrioritySchema.optional().openapi({ description: 'Ignored for requesters.' }),
  })
  .openapi('CreateTicketBody')

export const UpdateTicketBodySchema = z
  .object({
    status: TicketStatusSchema.optional(),
    priority: TicketPrioritySchema.optional(),
    assigneeId: Uuid.nullable().optional().openapi({
      description: 'A staff member of the organization, or null to unassign.',
    }),
  })
  .openapi('UpdateTicketBody')

export const TicketMessageSchema = z
  .object({
    id: Uuid,
    ticketId: Uuid,
    authorId: Uuid,
    visibility: TicketMessageVisibilitySchema,
    body: z.string(),
    createdAt: IsoDateTime,
  })
  .openapi('TicketMessage')

export const TicketMessageListSchema = z
  .object({ items: z.array(TicketMessageSchema) })
  .openapi('TicketMessageList')

export const CreateTicketMessageBodySchema = z
  .object({
    body: z
      .string()
      .min(TICKET_MESSAGE_BODY.min)
      .max(TICKET_MESSAGE_BODY.max)
      .openapi({ example: 'Thanks, I will check the invoice today.' }),
    visibility: TicketMessageVisibilitySchema.optional().openapi({
      description: 'Defaults to public. Internal notes are staff-only.',
    }),
  })
  .openapi('CreateTicketMessageBody')

export const ListTicketsQuerySchema = z.object({
  status: TicketStatusSchema.optional(),
  priority: TicketPrioritySchema.optional(),
  assignee: z
    .union([z.enum(['me', 'unassigned']), Uuid])
    .optional()
    .openapi({ description: '`me`, `unassigned`, or a user id.' }),
  q: z
    .string()
    .max(200)
    .optional()
    .openapi({ description: 'Substring of subject or description.' }),
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
})

const ticketIdParams = z.object({ id: Uuid })

export const listTicketsRoute = createRoute({
  method: 'get',
  path: '/tickets',
  tags: ['Tickets'],
  summary: 'List tickets, newest first (requesters see only their own)',
  security: bearerAuth,
  request: { query: ListTicketsQuerySchema },
  responses: {
    200: json(TicketPageSchema, 'A page of tickets'),
    401: errorResponses[401],
    422: errorResponses[422],
  },
})

export const createTicketRoute = createRoute({
  method: 'post',
  path: '/tickets',
  tags: ['Tickets'],
  summary: 'Open a ticket',
  security: bearerAuth,
  request: {
    body: { content: { 'application/json': { schema: CreateTicketBodySchema } }, required: true },
  },
  responses: {
    201: json(TicketSchema, 'Created'),
    401: errorResponses[401],
    403: errorResponses[403],
    422: errorResponses[422],
  },
})

export const getTicketRoute = createRoute({
  method: 'get',
  path: '/tickets/{id}',
  tags: ['Tickets'],
  summary: 'Get one ticket',
  security: bearerAuth,
  request: { params: ticketIdParams },
  responses: {
    200: json(TicketSchema, 'The ticket'),
    401: errorResponses[401],
    404: errorResponses[404],
  },
})

export const updateTicketRoute = createRoute({
  method: 'patch',
  path: '/tickets/{id}',
  tags: ['Tickets'],
  summary: 'Change a ticket status, priority or assignee (staff only)',
  security: bearerAuth,
  request: {
    params: ticketIdParams,
    body: { content: { 'application/json': { schema: UpdateTicketBodySchema } }, required: true },
  },
  responses: {
    200: json(TicketSchema, 'The updated ticket'),
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    422: errorResponses[422],
  },
})

export const listTicketMessagesRoute = createRoute({
  method: 'get',
  path: '/tickets/{id}/messages',
  tags: ['Tickets'],
  summary: 'List a ticket conversation, oldest first (requesters never see internal notes)',
  security: bearerAuth,
  request: { params: ticketIdParams },
  responses: {
    200: json(TicketMessageListSchema, 'The conversation'),
    401: errorResponses[401],
    404: errorResponses[404],
  },
})

export const createTicketMessageRoute = createRoute({
  method: 'post',
  path: '/tickets/{id}/messages',
  tags: ['Tickets'],
  summary: 'Add a public reply or an internal note',
  security: bearerAuth,
  request: {
    params: ticketIdParams,
    body: {
      content: { 'application/json': { schema: CreateTicketMessageBodySchema } },
      required: true,
    },
  },
  responses: {
    201: json(TicketMessageSchema, 'Created'),
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    422: errorResponses[422],
  },
})
