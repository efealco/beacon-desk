import { createRoute, z } from '@hono/zod-openapi'
import {
  TICKET_DESCRIPTION,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_SUBJECT,
} from '@beacon/domain'
import { bearerAuth, errorResponses, IsoDateTime, json, pageOf, Uuid } from './common'

export const TicketStatusSchema = z.enum(TICKET_STATUSES).openapi('TicketStatus')
export const TicketPrioritySchema = z.enum(TICKET_PRIORITIES).openapi('TicketPriority')

export const TicketSchema = z
  .object({
    id: Uuid,
    subject: z.string(),
    description: z.string(),
    status: TicketStatusSchema,
    priority: TicketPrioritySchema,
    requesterId: Uuid,
    assigneeId: Uuid.nullable(),
    createdAt: IsoDateTime,
    updatedAt: IsoDateTime,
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

export const ListTicketsQuerySchema = z.object({
  status: TicketStatusSchema.optional(),
  assigneeId: Uuid.optional(),
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
})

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
  request: { params: z.object({ id: Uuid }) },
  responses: {
    200: json(TicketSchema, 'The ticket'),
    401: errorResponses[401],
    404: errorResponses[404],
  },
})
