import { forbidden } from '../shared/errors'
import type { Actor } from './actor'
import type { Role } from './role'

/**
 * Role-based permission matrix. This is the only place that maps roles to capabilities;
 * use cases ask `assertCan(actor, permission)` and never compare roles themselves.
 * Resource-level rules (e.g. "requesters see only their own tickets") live in each
 * module's policy file, next to the entity.
 */
const MATRIX = {
  'ticket:create': ['owner', 'admin', 'agent', 'requester'],
  'ticket:read': ['owner', 'admin', 'agent', 'requester'],
  'ticket:read-all': ['owner', 'admin', 'agent'],
  'ticket:update': ['owner', 'admin', 'agent'],
  'ticket:assign': ['owner', 'admin', 'agent'],
  'ticket:internal-note': ['owner', 'admin', 'agent'],
  'ai:use': ['owner', 'admin', 'agent'],
  'knowledge:read': ['owner', 'admin', 'agent', 'requester'],
  'knowledge:manage': ['owner', 'admin'],
  'sla:manage': ['owner', 'admin'],
  'member:read': ['owner', 'admin', 'agent'],
  'member:manage': ['owner', 'admin'],
  'analytics:read': ['owner', 'admin'],
  'ai:usage': ['owner', 'admin'],
  'audit:read': ['owner', 'admin'],
} as const satisfies Record<string, readonly Role[]>

export type Permission = keyof typeof MATRIX

export const PERMISSIONS = Object.keys(MATRIX) as Permission[]

export function can(actor: Pick<Actor, 'role'>, permission: Permission): boolean {
  return (MATRIX[permission] as readonly Role[]).includes(actor.role)
}

export function assertCan(actor: Pick<Actor, 'role'>, permission: Permission): void {
  if (!can(actor, permission)) {
    throw forbidden(`permission.${permission}`, `Your role cannot perform "${permission}".`)
  }
}
