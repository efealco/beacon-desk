import { describe, expect, it } from 'vitest'
import { assertCan, can } from './permissions'

describe('permissions', () => {
  it('lets admins manage members but not agents', () => {
    expect(can({ role: 'admin' }, 'member:manage')).toBe(true)
    expect(can({ role: 'agent' }, 'member:manage')).toBe(false)
  })

  it('throws a forbidden AppError when the role lacks the permission', () => {
    expect(() => assertCan({ role: 'requester' }, 'ai:use')).toThrowError(
      expect.objectContaining({ kind: 'forbidden', code: 'permission.ai:use' }),
    )
  })
})
