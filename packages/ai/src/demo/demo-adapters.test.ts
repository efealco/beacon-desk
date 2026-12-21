import { describe, expect, it } from 'vitest'
import { asArticleId } from '@beacon/domain'
import { DEMO_MODEL } from '../models'
import { DemoReplyDrafter, DemoTicketTriager } from './demo-adapters'
import { SwitchableAiProvider } from '../switchable-provider'

describe('DemoTicketTriager', () => {
  it('treats a server error on the payment step as technical, not billing', async () => {
    const result = await new DemoTicketTriager().triage({
      subject: 'Checkout fails with error 502 since this morning',
      description: 'Our customers get a 502 on the payment step.',
    })
    expect(result.output.category).toBe('technical')
  })

  const triager = new DemoTicketTriager()

  it('classifies with keyword rules and labels the output as demo', async () => {
    const result = await triager.triage({
      subject: 'Charged twice',
      description: 'I was charged twice for the same order. This is unacceptable!!',
    })
    expect(result).toMatchObject({ provider: 'demo', model: DEMO_MODEL })
    expect(result.output).toEqual({
      category: 'billing',
      suggestedPriority: 'high',
      sentiment: 'negative',
      summary: 'I was charged twice for the same order.',
    })
  })

  it('falls back to neutral, other and normal when nothing matches', async () => {
    const result = await triager.triage({ subject: 'Hello', description: 'Just saying hi.' })
    expect(result.output).toMatchObject({
      category: 'other',
      suggestedPriority: 'normal',
      sentiment: 'neutral',
    })
  })

  it('recognises urgent outages and password problems', async () => {
    const outage = await triager.triage({
      subject: 'Site is down',
      description: 'Nobody can access the portal.',
    })
    expect(outage.output).toMatchObject({ suggestedPriority: 'urgent' })
    const login = await triager.triage({
      subject: 'Cannot log in',
      description: 'Password reset fails.',
    })
    expect(login.output).toMatchObject({ category: 'account' })
  })
})

describe('DemoReplyDrafter', () => {
  const drafter = new DemoReplyDrafter()
  const article = {
    articleId: asArticleId('a-1'),
    title: 'Refund timing',
    body: 'Refunds arrive within 14 days. Check your bank.',
  }

  it('builds the reply from the given articles and cites all of them', async () => {
    const result = await drafter.draft({ subject: 'Refund', description: 'When?' }, [], [article])
    expect(result.output.body).toContain('- Refund timing: Refunds arrive within 14 days.')
    expect(result.output.citations).toEqual([{ articleId: 'a-1', title: 'Refund timing' }])
    expect(result.provider).toBe('demo')
  })

  it('promises a follow-up and cites nothing when no article matches', async () => {
    const result = await drafter.draft({ subject: 'Odd question', description: 'x' }, [], [])
    expect(result.output.body).toContain('an agent will follow up')
    expect(result.output.citations).toEqual([])
  })
})

describe('SwitchableAiProvider', () => {
  it('starts in demo mode and returns to demo when the key is cleared', () => {
    const provider = new SwitchableAiProvider('server')
    expect(provider.current().kind).toBe('demo')
    provider.useClaude('sk-test-not-real')
    expect(provider.current()).toMatchObject({ kind: 'claude', model: 'claude-opus-5-5' })
    provider.useDemo()
    expect(provider.current().kind).toBe('demo')
  })
})
