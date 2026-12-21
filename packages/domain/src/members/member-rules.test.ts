import { describe, expect, it } from 'vitest'
import type { Actor } from '../identity/actor'
import type { Role } from '../identity/role'
import type { Membership } from '../identity/user'
import { asOrganizationId, asUserId } from '../shared/ids'
import {
  assertCanChangeRole,
  assertCanManageRole,
  assertCanRemoveMember,
  canManageRole,
} from './member-rules'

const org = asOrganizationId('org-1')
const at = new Date('2026-01-01T09:00:00Z')
const member = (id: string, role: Role): Membership => ({
  organizationId: org,
  userId: asUserId(id),
  role,
  createdAt: at,
})
const actorOf = (id: string, role: Role): Actor => ({
  userId: asUserId(id),
  organizationId: org,
  role,
})

const roster = [
  member('owner-1', 'owner'),
  member('owner-2', 'owner'),
  member('admin-1', 'admin'),
  member('agent-1', 'agent'),
  member('requester-1', 'requester'),
]

describe('canManageRole matrix', () => {
  it.each<[Role, Role, boolean]>([
    ['owner', 'owner', true],
    ['owner', 'admin', true],
    ['owner', 'agent', true],
    ['owner', 'requester', true],
    ['admin', 'owner', false],
    ['admin', 'admin', false],
    ['admin', 'agent', true],
    ['admin', 'requester', true],
    ['agent', 'requester', false],
    ['requester', 'requester', false],
  ])('%s managing a %s role -> %s', (actorRole, role, expected) => {
    expect(canManageRole(actorRole, role)).toBe(expected)
  })

  it('reports owner-only operations as members.owner_required', () => {
    expect(() => assertCanManageRole('admin', 'owner')).toThrowError(
      expect.objectContaining({ kind: 'forbidden', code: 'members.owner_required' }),
    )
  })
})

describe('assertCanChangeRole', () => {
  it('lets an owner promote an agent to admin', () => {
    expect(() =>
      assertCanChangeRole(actorOf('owner-1', 'owner'), member('agent-1', 'agent'), 'admin', roster),
    ).not.toThrow()
  })

  it('stops an admin from granting the admin role', () => {
    expect(() =>
      assertCanChangeRole(actorOf('admin-1', 'admin'), member('agent-1', 'agent'), 'admin', roster),
    ).toThrowError(expect.objectContaining({ code: 'members.owner_required' }))
  })

  it('stops an admin from changing an admin or an owner', () => {
    expect(() =>
      assertCanChangeRole(actorOf('admin-1', 'admin'), member('owner-1', 'owner'), 'agent', roster),
    ).toThrowError(expect.objectContaining({ code: 'members.owner_required' }))
  })

  it('keeps at least one owner when the last owner is demoted', () => {
    const solo = [member('owner-1', 'owner'), member('agent-1', 'agent')]
    expect(() =>
      assertCanChangeRole(actorOf('owner-1', 'owner'), member('owner-1', 'owner'), 'admin', solo),
    ).toThrowError(expect.objectContaining({ kind: 'conflict', code: 'members.last_owner' }))
  })

  it('allows demoting an owner while another owner remains', () => {
    expect(() =>
      assertCanChangeRole(actorOf('owner-1', 'owner'), member('owner-2', 'owner'), 'agent', roster),
    ).not.toThrow()
  })
})

describe('assertCanRemoveMember', () => {
  it('stops an actor from removing themselves', () => {
    expect(() =>
      assertCanRemoveMember(actorOf('owner-1', 'owner'), member('owner-1', 'owner'), roster),
    ).toThrowError(
      expect.objectContaining({ kind: 'forbidden', code: 'members.cannot_remove_self' }),
    )
  })

  it('refuses to remove the last owner', () => {
    const solo = [member('owner-1', 'owner'), member('admin-1', 'admin')]
    const other = actorOf('admin-1', 'admin')
    expect(() => assertCanRemoveMember(other, member('owner-1', 'owner'), solo)).toThrowError(
      expect.objectContaining({ code: 'members.owner_required' }),
    )
    expect(() =>
      assertCanRemoveMember(actorOf('owner-2', 'owner'), member('owner-1', 'owner'), solo),
    ).toThrowError(expect.objectContaining({ code: 'members.last_owner' }))
  })

  it('lets an admin remove an agent and forbids removing an admin', () => {
    expect(() =>
      assertCanRemoveMember(actorOf('admin-1', 'admin'), member('agent-1', 'agent'), roster),
    ).not.toThrow()
    expect(() =>
      assertCanRemoveMember(actorOf('owner-1', 'owner'), member('admin-1', 'admin'), roster),
    ).not.toThrow()
    expect(() =>
      assertCanRemoveMember(
        actorOf('agent-1', 'agent'),
        member('requester-1', 'requester'),
        roster,
      ),
    ).toThrowError(expect.objectContaining({ code: 'members.owner_required' }))
  })
})
