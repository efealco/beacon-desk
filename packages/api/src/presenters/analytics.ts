import type { AnalyticsOverview } from '@beacon/application'

/** Overview -> wire format. Field by field, so the contract is explicit and nothing leaks. */
export const presentAnalyticsOverview = (overview: AnalyticsOverview) => ({
  range: { ...overview.range },
  tickets: {
    created: overview.tickets.created,
    volumeByDay: overview.tickets.volumeByDay.map((day) => ({
      day: day.day,
      created: day.created,
    })),
    backlogByStatus: overview.tickets.backlogByStatus.map((b) => ({
      status: b.status,
      count: b.count,
    })),
  },
  responseTimes: {
    firstResponse: { ...overview.responseTimes.firstResponse },
    resolution: { ...overview.responseTimes.resolution },
  },
  sla: {
    firstResponse: { ...overview.sla.firstResponse },
    resolution: { ...overview.sla.resolution },
  },
  ai: { ...overview.ai },
})
