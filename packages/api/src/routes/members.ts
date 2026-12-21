import {
  addMemberRoute,
  changeMemberRoleRoute,
  listMembersRoute,
  removeMemberRoute,
} from '@beacon/contracts'
import { asUserId } from '@beacon/domain'
import { requireActor } from '../middleware/authenticate'
import { presentMember } from '../presenters/members'
import { createRouter } from '../router'

/** Thin handlers: validate (contracts) -> call one use case -> present. No business logic. */
export const membersRoutes = createRouter()
  .openapi(listMembersRoute, async (c) => {
    const members = await c.var.application.members.list.execute(requireActor(c))
    return c.json({ items: members.map(presentMember) }, 200)
  })
  .openapi(addMemberRoute, async (c) => {
    const member = await c.var.application.members.add.execute(requireActor(c), c.req.valid('json'))
    return c.json(presentMember(member), 201)
  })
  .openapi(changeMemberRoleRoute, async (c) => {
    const { userId } = c.req.valid('param')
    const member = await c.var.application.members.changeRole.execute(requireActor(c), {
      userId: asUserId(userId),
      role: c.req.valid('json').role,
    })
    return c.json(presentMember(member), 200)
  })
  .openapi(removeMemberRoute, async (c) => {
    await c.var.application.members.remove.execute(requireActor(c), {
      userId: asUserId(c.req.valid('param').userId),
    })
    return c.body(null, 204)
  })
