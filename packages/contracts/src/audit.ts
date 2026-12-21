import { createRoute, z } from '@hono/zod-openapi'
import { AUDIT_SUBJECT_TYPES } from '@beacon/domain'
import { bearerAuth, errorResponses, IsoDateTime, json, Uuid } from './common'

export const AuditSubjectTypeSchema = z.enum(AUDIT_SUBJECT_TYPES).openapi('AuditSubjectType')

/** One row of the audit trail. `summary` is short plain text; `metadata` holds ids and enums only. */
export const AuditEventSchema = z
  .object({
    id: Uuid,
    actorId: Uuid.nullable().openapi({ description: 'Null for system events.' }),
    action: z.string().openapi({ example: 'ticket.updated' }),
    subjectType: AuditSubjectTypeSchema,
    subjectId: z.string().nullable(),
    summary: z.string(),
    metadata: z
      .record(
        z.string(),
        z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.string())]),
      )
      .openapi({
        description: 'Non-secret facts, e.g. changed field names. Never message bodies.',
      }),
    occurredAt: IsoDateTime,
  })
  .openapi('AuditEvent')

export const AuditEventPageSchema = z
  .object({
    items: z.array(AuditEventSchema),
    nextCursor: z.string().nullable(),
  })
  .openapi('AuditEventPage')

export const ListAuditEventsQuerySchema = z.object({
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  action: z.string().min(1).max(100).optional().openapi({ example: 'ticket.updated' }),
  actorId: Uuid.optional(),
})

export const listAuditEventsRoute = createRoute({
  method: 'get',
  path: '/audit-events',
  tags: ['Audit'],
  summary: 'Newest-first audit trail of the organization. Owners and admins only.',
  security: bearerAuth,
  request: { query: ListAuditEventsQuerySchema },
  responses: {
    200: json(AuditEventPageSchema, 'A page of audit events'),
    401: errorResponses[401],
    403: errorResponses[403],
    422: errorResponses[422],
  },
})
