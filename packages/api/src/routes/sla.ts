import { getSlaPoliciesRoute, updateSlaPoliciesRoute } from '@beacon/contracts'
import { requireActor } from '../middleware/authenticate'
import { presentSlaPolicy } from '../presenters/sla'
import { createRouter } from '../router'

/** Thin handlers: validate (contracts) -> call one use case -> present. No business logic. */
export const slaRoutes = createRouter()
  .openapi(getSlaPoliciesRoute, async (c) => {
    const policies = await c.var.application.sla.getPolicies.execute(requireActor(c))
    return c.json({ items: policies.map(presentSlaPolicy) }, 200)
  })
  .openapi(updateSlaPoliciesRoute, async (c) => {
    const policies = await c.var.application.sla.updatePolicies.execute(
      requireActor(c),
      c.req.valid('json'),
    )
    return c.json({ items: policies.map(presentSlaPolicy) }, 200)
  })
