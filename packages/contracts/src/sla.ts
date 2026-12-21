import { createRoute, z } from '@hono/zod-openapi'
import { SLA_MINUTES, SLA_TARGETS, TICKET_PRIORITIES } from '@beacon/domain'
import { bearerAuth, errorResponses, IsoDateTime, json } from './common'

// Declared here rather than imported from ./tickets, which imports this file.
const PrioritySchema = z.enum(TICKET_PRIORITIES)

export const SlaStateSchema = z
  .enum(['on_track', 'at_risk', 'breached', 'met', 'paused'])
  .openapi('SlaState', {
    description:
      'Running targets are on_track, at_risk or breached. Completed targets are met or breached. paused means the ticket was resolved or closed before the target was completed.',
  })

export const SlaTargetNameSchema = z.enum(SLA_TARGETS).openapi('SlaTargetName')

/** One target of a ticket: its state, due instant and completion instant (null while running). */
export const SlaTargetStatusSchema = z
  .object({
    state: SlaStateSchema,
    dueAt: IsoDateTime,
    completedAt: IsoDateTime.nullable(),
  })
  .openapi('SlaTargetStatus')

export const TicketSlaSchema = z
  .object({
    firstResponse: SlaTargetStatusSchema,
    resolution: SlaTargetStatusSchema,
  })
  .openapi('TicketSla', { description: 'Derived on every read, never stored.' })

export const SlaPolicySchema = z
  .object({
    priority: PrioritySchema,
    firstResponseMinutes: z.number().int().min(SLA_MINUTES.min).max(SLA_MINUTES.max),
    resolutionMinutes: z.number().int().min(SLA_MINUTES.min).max(SLA_MINUTES.max),
    updatedAt: IsoDateTime,
  })
  .openapi('SlaPolicy')

export const SlaPolicyListSchema = z
  .object({ items: z.array(SlaPolicySchema) })
  .openapi('SlaPolicyList')

export const UpdateSlaPoliciesBodySchema = z
  .object({
    policies: z
      .array(
        z.object({
          priority: PrioritySchema,
          firstResponseMinutes: z.number().int().min(SLA_MINUTES.min).max(SLA_MINUTES.max),
          resolutionMinutes: z.number().int().min(SLA_MINUTES.min).max(SLA_MINUTES.max),
        }),
      )
      .length(TICKET_PRIORITIES.length)
      .openapi({ description: 'Exactly one entry per priority (low, normal, high, urgent).' }),
  })
  .openapi('UpdateSlaPoliciesBody')

export const getSlaPoliciesRoute = createRoute({
  method: 'get',
  path: '/sla/policies',
  tags: ['SLA'],
  summary: 'Get the SLA policy for every priority (staff only)',
  security: bearerAuth,
  responses: {
    200: json(SlaPolicyListSchema, 'The policy table'),
    401: errorResponses[401],
    403: errorResponses[403],
  },
})

export const updateSlaPoliciesRoute = createRoute({
  method: 'put',
  path: '/sla/policies',
  tags: ['SLA'],
  summary: 'Replace the SLA policy table. Owners and admins only.',
  security: bearerAuth,
  request: {
    body: {
      content: { 'application/json': { schema: UpdateSlaPoliciesBodySchema } },
      required: true,
    },
  },
  responses: {
    200: json(SlaPolicyListSchema, 'The saved policy table'),
    401: errorResponses[401],
    403: errorResponses[403],
    422: errorResponses[422],
  },
})
