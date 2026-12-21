import { describe, expect, it } from 'vitest'
import { asOrganizationId, asTicketId, type Actor, type TicketPriority } from '@beacon/domain'
import { createTestContext, seedMember, type TestContext } from '../testing'
import { InMemoryJobQueue } from '../platform/in-memory-job-queue'
import { ManualJobTimer } from '../testing/manual-job-timer'
import { registerSlaJobs, SLA_SCAN_JOB } from './sla-jobs'

const MIN = 60_000

async function openTicket(ctx: TestContext, actor: Actor, priority?: TicketPriority) {
  const requester = await seedMember(ctx, 'requester', { organizationId: actor.organizationId })
  return ctx.app.tickets.create.execute(requester.actor, {
    subject: 'Printer on fire',
    description: 'Smoke is coming out of the printer.',
    ...(priority ? { priority } : {}),
  })
}

describe('ticket views include the SLA state', () => {
  it('returns the derived sla on create, get and list with the default policy', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const ticket = await openTicket(ctx, agent.actor)

    expect(ticket.sla.firstResponse.state).toBe('on_track')
    expect(ticket.sla.firstResponse.dueAt.getTime()).toBe(ticket.createdAt.getTime() + 480 * MIN)

    const fetched = await ctx.app.tickets.get.execute(agent.actor, asTicketId(ticket.id))
    expect(fetched.sla).toEqual(ticket.sla)
    const page = await ctx.app.tickets.list.execute(agent.actor)
    expect(page.items[0]?.sla.resolution.state).toBe('on_track')
  })

  it('uses the stored policy of the organization and ignores other organizations', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const admin = await seedMember(ctx, 'admin', { organizationId: agent.actor.organizationId })
    await ctx.app.sla.updatePolicies.execute(admin.actor, {
      policies: (['low', 'normal', 'high', 'urgent'] as const).map((priority) => ({
        priority,
        firstResponseMinutes: 15,
        resolutionMinutes: 60,
      })),
    })
    const ticket = await openTicket(ctx, agent.actor)
    expect(ticket.sla.firstResponse.dueAt.getTime()).toBe(ticket.createdAt.getTime() + 15 * MIN)

    const otherAgent = await seedMember(ctx, 'agent', { organizationId: 'org-other' })
    const otherTicket = await openTicket(ctx, otherAgent.actor)
    expect(otherTicket.sla.firstResponse.dueAt.getTime()).toBe(
      otherTicket.createdAt.getTime() + 480 * MIN,
    )
  })

  it('marks the first response met once staff replied in time', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const ticket = await openTicket(ctx, agent.actor, 'urgent')
    ctx.deps.clock.advance(10 * MIN)
    const updated = await ctx.app.tickets.addMessage.execute(agent.actor, {
      ticketId: asTicketId(ticket.id),
      body: 'We are on it.',
      visibility: 'public',
    })
    expect(updated.id).toBeDefined()
    const fetched = await ctx.app.tickets.get.execute(agent.actor, asTicketId(ticket.id))
    expect(fetched.sla.firstResponse.state).toBe('met')
  })
})

describe('GetSlaPolicies and UpdateSlaPolicies', () => {
  const full = (overrides: Partial<Record<TicketPriority, number>> = {}) =>
    (['low', 'normal', 'high', 'urgent'] as const).map((priority) => ({
      priority,
      firstResponseMinutes: overrides[priority] ?? 60,
      resolutionMinutes: 1440,
    }))

  it('returns the defaults before anything is stored, in priority order', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const policies = await ctx.app.sla.getPolicies.execute(agent.actor)
    expect(policies.map((p) => [p.priority, p.firstResponseMinutes])).toEqual([
      ['low', 1440],
      ['normal', 480],
      ['high', 120],
      ['urgent', 30],
    ])
  })

  it('lets owners and admins replace the whole table and persists it', async () => {
    const ctx = createTestContext()
    const owner = await seedMember(ctx, 'owner')
    const saved = await ctx.app.sla.updatePolicies.execute(owner.actor, {
      policies: full({ urgent: 5 }),
    })
    expect(saved.find((p) => p.priority === 'urgent')?.firstResponseMinutes).toBe(5)
    const read = await ctx.app.sla.getPolicies.execute(owner.actor)
    expect(read.find((p) => p.priority === 'urgent')?.firstResponseMinutes).toBe(5)
  })

  it('forbids agents and requesters from editing, and hides edits from other tenants', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    await expect(
      ctx.app.sla.updatePolicies.execute(agent.actor, { policies: full() }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'permission.sla:manage' })

    const admin = await seedMember(ctx, 'admin')
    await ctx.app.sla.updatePolicies.execute(admin.actor, { policies: full({ urgent: 1 }) })
    const elsewhere = await seedMember(ctx, 'agent', { organizationId: 'org-elsewhere' })
    const read = await ctx.app.sla.getPolicies.execute(elsewhere.actor)
    expect(read.find((p) => p.priority === 'urgent')?.firstResponseMinutes).toBe(30)
  })

  it('rejects partial tables and invalid targets with validation errors', async () => {
    const ctx = createTestContext()
    const admin = await seedMember(ctx, 'admin')
    await expect(
      ctx.app.sla.updatePolicies.execute(admin.actor, { policies: full().slice(1) }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'sla.incomplete_policies' })
    await expect(
      ctx.app.sla.updatePolicies.execute(admin.actor, { policies: full({ low: 0 }) }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'sla.invalid_target' })
    await expect(
      ctx.app.sla.updatePolicies.execute(admin.actor, {
        policies: full({ high: 2000 }).map((p) => ({ ...p, resolutionMinutes: 60 })),
      }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'sla.invalid_target' })
  })
})

describe('sla.scan', () => {
  it('emits at_risk then breached once per ticket and target and never repeats them', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const ticket = await openTicket(ctx, agent.actor) // normal: first response due in 480 min

    ctx.deps.clock.advance(400 * MIN) // 80 minutes left: at risk
    expect(await ctx.app.sla.scan.execute()).toBe(1)
    expect(await ctx.app.sla.scan.execute()).toBe(0)

    ctx.deps.clock.advance(100 * MIN) // past the first response due instant
    expect(await ctx.app.sla.scan.execute()).toBe(1)
    expect(await ctx.app.sla.scan.execute()).toBe(0)

    expect(slaEvents(ctx).map((e) => [e.type, e.target])).toEqual([
      ['sla.at_risk', 'firstResponse'],
      ['sla.breached', 'firstResponse'],
    ])
    expect(slaEvents(ctx).every((e) => e.ticketId === ticket.id)).toBe(true)
    expect(slaEvents(ctx).every((e) => e.organizationId === agent.actor.organizationId)).toBe(true)
  })

  it('ignores completed targets and tickets that are resolved or closed', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const answered = await openTicket(ctx, agent.actor)
    await ctx.app.tickets.addMessage.execute(agent.actor, {
      ticketId: asTicketId(answered.id),
      body: 'Looking now.',
      visibility: 'public',
    })
    const resolved = await openTicket(ctx, agent.actor)
    await ctx.app.tickets.update.execute(agent.actor, {
      ticketId: asTicketId(resolved.id),
      status: 'resolved',
    })

    ctx.deps.clock.advance(10_000 * MIN) // far past every target
    // Only the still-open ticket counts, and only its running resolution target.
    expect(await ctx.app.sla.scan.execute()).toBe(1)
    expect(slaEvents(ctx)).toEqual([
      expect.objectContaining({
        type: 'sla.breached',
        target: 'resolution',
        ticketId: answered.id,
      }),
    ])
  })

  it('does not emit events for another organization when only one has breaches', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent', { organizationId: 'org-one' })
    await openTicket(ctx, agent.actor)
    ctx.deps.clock.advance(10_000 * MIN)
    await ctx.app.sla.scan.execute()
    expect(
      ctx.deps.events.events.every((e) => e.organizationId === asOrganizationId('org-one')),
    ).toBe(true)
  })
})

describe('job queue wiring', () => {
  it('runs sla.scan on the schedule and stops cleanly', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    await openTicket(ctx, agent.actor)
    const timer = new ManualJobTimer()
    const jobs = new InMemoryJobQueue(timer)
    await registerSlaJobs(jobs, ctx.app.sla, 60_000)
    await jobs.start()

    ctx.deps.clock.advance(400 * MIN) // at risk
    timer.advance(60_000) // first tick
    await flush()
    ctx.deps.clock.advance(100 * MIN) // breached
    timer.advance(60_000) // second tick
    timer.advance(60_000) // third tick: nothing new
    await flush()
    expect(slaEvents(ctx).map((e) => e.type)).toEqual(['sla.at_risk', 'sla.breached'])

    await jobs.stop()
    expect(timer.armed).toBe(0)
    expect(SLA_SCAN_JOB).toBe('sla.scan')
  })
})

/** Only the SLA events, so assertions ignore unrelated ticket events. */
function slaEvents(ctx: TestContext) {
  return ctx.deps.events.events.filter(
    (e): e is Extract<typeof e, { type: 'sla.at_risk' | 'sla.breached' }> =>
      e.type === 'sla.at_risk' || e.type === 'sla.breached',
  )
}

/** Lets queued microtasks (the job itself) settle before asserting. */
async function flush(): Promise<void> {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve))
}
