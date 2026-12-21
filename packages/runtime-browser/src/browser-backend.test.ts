import { describe, expect, it } from 'vitest'
import { DEMO_PASSWORD, DEMO_PERSONAS } from '@beacon/db'
import { createBrowserBackend } from './browser-backend'

describe('browser backend', () => {
  it('serves the real API under the base path, seeded with demo data', async () => {
    const backend = createBrowserBackend({ basePath: '/beacon-desk/' })
    const origin = 'https://example.test'

    expect(backend.handles(new URL(`${origin}/beacon-desk/api/tickets`))).toBe(true)
    expect(backend.handles(new URL(`${origin}/beacon-desk/tickets`))).toBe(false)

    const health = await backend.fetch(new Request(`${origin}/beacon-desk/api/health`))
    expect(await health.json()).toMatchObject({ status: 'ok', runtime: 'browser' })

    const signIn = await backend.fetch(
      new Request(`${origin}/beacon-desk/api/auth/sign-in`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: DEMO_PERSONAS[0].email, password: DEMO_PASSWORD }),
      }),
    )
    expect(signIn.status).toBe(200)
    const { token } = (await signIn.json()) as { token: string }

    const tickets = await backend.fetch(
      new Request(`${origin}/beacon-desk/api/tickets`, {
        headers: { authorization: `Bearer ${token}` },
      }),
    )
    expect(((await tickets.json()) as { items: unknown[] }).items.length).toBeGreaterThan(0)
  }, 30_000)
})
