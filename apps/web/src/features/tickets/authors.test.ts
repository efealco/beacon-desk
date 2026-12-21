import { describe, expect, it } from 'vitest'
import { resolveAuthorName } from './authors'

const REQUESTER = 'requester-id'
const AGENT = 'agent-id'
const names = new Map([[AGENT, 'Sam Rivera']])

describe('resolveAuthorName', () => {
  it('uses the signed-in user name for their own messages', () => {
    expect(
      resolveAuthorName({
        authorId: REQUESTER,
        requesterId: REQUESTER,
        selfId: REQUESTER,
        selfName: 'Riley Chen',
        memberNames: new Map(),
      }),
    ).toBe('Riley Chen')
  })

  it('uses the member list for other staff', () => {
    expect(
      resolveAuthorName({
        authorId: AGENT,
        requesterId: REQUESTER,
        selfId: REQUESTER,
        selfName: 'Riley Chen',
        memberNames: names,
      }),
    ).toBe('Sam Rivera')
  })

  it('falls back to Requester for the ticket requester when no name is known', () => {
    expect(
      resolveAuthorName({
        authorId: REQUESTER,
        requesterId: REQUESTER,
        selfId: AGENT,
        selfName: 'Sam Rivera',
        memberNames: new Map(),
      }),
    ).toBe('Requester')
  })

  it('falls back to Agent for any other unknown author', () => {
    expect(
      resolveAuthorName({
        authorId: 'someone-else',
        requesterId: REQUESTER,
        selfId: REQUESTER,
        selfName: undefined,
        memberNames: new Map(),
      }),
    ).toBe('Agent')
  })
})
