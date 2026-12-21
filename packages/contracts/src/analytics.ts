import { createRoute, z } from '@hono/zod-openapi'
import { ANALYTICS_RANGE, TICKET_STATUSES } from '@beacon/domain'
import { bearerAuth, errorResponses, json } from './common'

const Day = z.iso.date().openapi({ example: '2026-01-31', description: 'UTC calendar day.' })
const Count = z.number().int().nonnegative()
const Rate = z.number().min(0).max(1).nullable().openapi({
  description: 'Share from 0 to 1. Null when there is nothing to divide by yet.',
})

export const AnalyticsOverviewQuerySchema = z.object({
  from: Day.optional().openapi({
    description: `First day, inclusive. Defaults to 29 days before \`to\`. The window covers at most ${ANALYTICS_RANGE.maxDays} days.`,
  }),
  to: Day.optional().openapi({ description: 'Last day, inclusive. Defaults to today (UTC).' }),
})

const ComplianceSchema = z
  .object({
    met: Count,
    breached: Count,
    measured: Count.describe('met + breached: tickets whose outcome is already known.'),
    rate: Rate,
  })
  .openapi('SlaCompliance')

const MedianSchema = z
  .object({
    medianMinutes: z.number().nonnegative().nullable(),
    sample: Count,
  })
  .openapi('MedianMinutes')

export const AnalyticsOverviewSchema = z
  .object({
    range: z.object({
      from: Day,
      to: Day,
      days: z.number().int().min(1).max(ANALYTICS_RANGE.maxDays),
    }),
    tickets: z.object({
      created: Count,
      volumeByDay: z.array(z.object({ day: Day, created: Count })),
      backlogByStatus: z.array(z.object({ status: z.enum(TICKET_STATUSES), count: Count })),
    }),
    responseTimes: z.object({ firstResponse: MedianSchema, resolution: MedianSchema }),
    sla: z.object({ firstResponse: ComplianceSchema, resolution: ComplianceSchema }),
    ai: z.object({
      suggestionsCreated: Count,
      accepted: Count,
      rejected: Count,
      failed: Count,
      pending: Count,
      acceptanceRate: Rate,
      calls: Count,
      inputTokens: Count,
      outputTokens: Count,
      estimatedCostUsd: z.number().nonnegative().openapi({
        description: 'Estimate from list prices. Not a bill.',
      }),
    }),
  })
  .openapi('AnalyticsOverview', {
    description:
      'Owner and admin dashboard. Volume and AI figures cover the window; the backlog is a current snapshot.',
  })

export const getAnalyticsOverviewRoute = createRoute({
  method: 'get',
  path: '/analytics/overview',
  tags: ['Analytics'],
  summary:
    'Ticket volume, medians, SLA compliance and AI usage for a date range (owners and admins)',
  security: bearerAuth,
  request: { query: AnalyticsOverviewQuerySchema },
  responses: {
    200: json(AnalyticsOverviewSchema, 'The dashboard figures'),
    401: errorResponses[401],
    403: errorResponses[403],
    422: errorResponses[422],
  },
})
