import type { ApplicationDependencies } from '../dependencies'
import { AddMember } from './add-member'
import { ChangeMemberRole } from './change-member-role'
import { ListMembers } from './list-members'
import { RemoveMember } from './remove-member'

export const createMembersModule = (deps: ApplicationDependencies) => ({
  list: new ListMembers(deps),
  add: new AddMember(deps),
  changeRole: new ChangeMemberRole(deps),
  remove: new RemoveMember(deps),
})

export type MembersModule = ReturnType<typeof createMembersModule>
