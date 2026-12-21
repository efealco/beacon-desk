import { describe, expect, it } from 'vitest'
import { createTestContext, seedMember } from '../testing'

describe('identity use cases', () => {
  it('signs in, authenticates the token, and signs out', async () => {
    const ctx = createTestContext()
    const member = await seedMember(ctx, 'agent', { email: 'sam@example.test' })

    const session = await ctx.app.identity.signIn.execute({
      email: '  SAM@example.test ',
      password: member.password,
    })
    expect(session.actor).toEqual(member.actor)

    const auth = await ctx.app.identity.authenticate.execute(session.token)
    expect(auth.actor).toEqual(member.actor)

    await ctx.app.identity.signOut.execute(auth.sessionId)
    await expect(ctx.app.identity.authenticate.execute(session.token)).rejects.toMatchObject({
      kind: 'unauthenticated',
    })
  })

  it('gives the same error for an unknown email and a wrong password', async () => {
    const ctx = createTestContext()
    await seedMember(ctx, 'agent', { email: 'sam@example.test' })

    const expected = { kind: 'unauthenticated', message: 'Email or password is incorrect.' }

    await expect(
      ctx.app.identity.signIn.execute({ email: 'nobody@example.test', password: 'x' }),
    ).rejects.toMatchObject(expected)
    await expect(
      ctx.app.identity.signIn.execute({ email: 'sam@example.test', password: 'x' }),
    ).rejects.toMatchObject(expected)
  })

  it('rejects an expired session', async () => {
    const ctx = createTestContext()
    const member = await seedMember(ctx, 'agent')
    const { token } = await ctx.app.identity.signIn.execute({
      email: member.email,
      password: member.password,
    })

    ctx.deps.clock.advance(8 * 24 * 60 * 60 * 1000)

    await expect(ctx.app.identity.authenticate.execute(token)).rejects.toMatchObject({
      kind: 'unauthenticated',
    })
  })
})
