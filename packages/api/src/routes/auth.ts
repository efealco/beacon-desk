import { currentUserRoute, signInRoute, signOutRoute, signUpRoute } from '@beacon/contracts'
import type { SignInResult } from '@beacon/application'
import { requireActor, requireAuth } from '../middleware/authenticate'
import { authAddress, emailAndIpKey, rateLimitAuthAttempts } from '../middleware/auth-rate-limit'
import { presentCurrentUser } from '../presenters/presenters'
import { createRouter } from '../router'

const presentSession = (result: SignInResult) => ({
  ...presentCurrentUser(result),
  token: result.token,
  expiresAt: result.expiresAt.toISOString(),
})

const authRouter = createRouter()
// Middleware is registered before the chained routes: `.use` returns a plain Hono type.
authRouter.use('/auth/sign-up', rateLimitAuthAttempts)
authRouter.use('/auth/sign-in', rateLimitAuthAttempts)

export const authRoutes = authRouter
  .openapi(signUpRoute, async (c) => {
    const result = await c.var.application.identity.signUp.execute(c.req.valid('json'))
    return c.json(presentSession(result), 201)
  })
  .openapi(signInRoute, async (c) => {
    const body = c.req.valid('json')
    const result = await c.var.application.identity.signIn.execute(body)
    // A successful sign-in clears the email-and-IP counter; the IP counter keeps counting.
    await c.var.authRateLimit.emailAndIp.reset(emailAndIpKey(body.email, authAddress(c)))
    return c.json(presentSession(result), 200)
  })
  .openapi(currentUserRoute, async (c) => {
    const current = await c.var.application.identity.getCurrentUser.execute(requireActor(c))
    return c.json(presentCurrentUser(current), 200)
  })
  .openapi(signOutRoute, async (c) => {
    await c.var.application.identity.signOut.execute(requireAuth(c))
    return c.body(null, 204)
  })
