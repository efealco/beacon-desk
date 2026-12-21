import { z } from '@hono/zod-openapi'

export const IsoDateTime = z.iso.datetime().openapi({ example: '2026-01-01T09:00:00.000Z' })
export const Uuid = z.uuid().openapi({ example: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a001001' })

/** RFC 9457 problem details. Every non-2xx response has this shape. */
export const ProblemSchema = z
  .object({
    type: z.string().openapi({ example: 'about:blank' }),
    title: z.string().openapi({ example: 'Validation failed' }),
    status: z.number().int().openapi({ example: 422 }),
    code: z.string().openapi({ example: 'ticket.invalid_subject' }),
    detail: z.string().optional(),
    details: z.record(z.string(), z.unknown()).optional(),
  })
  .openapi('Problem')

export type Problem = z.infer<typeof ProblemSchema>

const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ProblemSchema } },
})

/** Standard error responses; spread into a route's `responses`. */
export const errorResponses = {
  400: problem('Malformed request'),
  401: problem('Missing or invalid session'),
  403: problem('Not allowed for this role'),
  404: problem('Resource not found'),
  409: problem('Conflict'),
  422: problem('Validation failed'),
  429: problem('Too many attempts. Retry-After says when to try again.'),
} as const

export const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    nextCursor: z.string().nullable(),
  })

export const bearerAuth = [{ bearerAuth: [] }]

export const json = <T extends z.ZodType>(schema: T, description: string) => ({
  description,
  content: { 'application/json': { schema } },
})
