import { currentUserRoute, signInRoute, signOutRoute } from '@beacon/contracts'
import { requireActor, requireAuth } from '../middleware/authenticate'
import { presentCurrentUser } from '../presenters/presenters'
import { createRouter } from '../router'

export const authRoutes = createRouter()
  .openapi(signInRoute, async (c) => {
    const result = await c.var.application.identity.signIn.execute(c.req.valid('json'))
    return c.json(
      {
        ...presentCurrentUser(result),
        token: result.token,
        expiresAt: result.expiresAt.toISOString(),
      },
      200,
    )
  })
  .openapi(currentUserRoute, async (c) => {
    const current = await c.var.application.identity.getCurrentUser.execute(requireActor(c))
    return c.json(presentCurrentUser(current), 200)
  })
  .openapi(signOutRoute, async (c) => {
    await c.var.application.identity.signOut.execute(requireAuth(c).sessionId)
    return c.body(null, 204)
  })
