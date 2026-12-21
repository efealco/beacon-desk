import { listAuditEventsRoute } from '@beacon/contracts'
import { requireActor } from '../middleware/authenticate'
import { presentAuditEvent } from '../presenters/audit'
import { createRouter } from '../router'

export const auditRoutes = createRouter().openapi(listAuditEventsRoute, async (c) => {
  const page = await c.var.application.audit.list.execute(requireActor(c), c.req.valid('query'))
  return c.json({ items: page.items.map(presentAuditEvent), nextCursor: page.nextCursor }, 200)
})
