import { createRoute, z } from '@hono/zod-openapi'
import { ROLES } from '@beacon/domain'
import { bearerAuth, errorResponses, IsoDateTime, json, Uuid } from './common'
import { UserSchema } from './auth'

export const MemberSchema = z
  .object({
    user: UserSchema,
    role: z.enum(ROLES),
    joinedAt: IsoDateTime,
  })
  .openapi('Member')

export const MemberListSchema = z.object({ items: z.array(MemberSchema) }).openapi('MemberList')

export const AddMemberBodySchema = z
  .object({
    name: z.string().max(200).openapi({ example: 'Jonas Weber' }),
    email: z.string().max(254).openapi({ example: 'jonas@lumen.example' }),
    role: z.enum(ROLES),
    initialPassword: z.string().max(1024).openapi({
      description: 'Used only when the email is new. At least 10 characters.',
    }),
  })
  .openapi('AddMemberBody')

export const ChangeMemberRoleBodySchema = z
  .object({ role: z.enum(ROLES) })
  .openapi('ChangeMemberRoleBody')

const MemberParamsSchema = z.object({ userId: Uuid })

export const listMembersRoute = createRoute({
  method: 'get',
  path: '/members',
  tags: ['Members'],
  summary: 'List the members of the current workspace (owners first)',
  security: bearerAuth,
  responses: {
    200: json(MemberListSchema, 'All members'),
    401: errorResponses[401],
    403: errorResponses[403],
  },
})

export const addMemberRoute = createRoute({
  method: 'post',
  path: '/members',
  tags: ['Members'],
  summary: 'Add a person to the workspace. Admins may add agents and requesters only.',
  security: bearerAuth,
  request: {
    body: { content: { 'application/json': { schema: AddMemberBodySchema } }, required: true },
  },
  responses: {
    201: json(MemberSchema, 'Added'),
    401: errorResponses[401],
    403: errorResponses[403],
    409: errorResponses[409],
    422: errorResponses[422],
  },
})

export const changeMemberRoleRoute = createRoute({
  method: 'patch',
  path: '/members/{userId}',
  tags: ['Members'],
  summary: 'Change a member role. Only owners can grant or revoke the owner role.',
  security: bearerAuth,
  request: {
    params: MemberParamsSchema,
    body: {
      content: { 'application/json': { schema: ChangeMemberRoleBodySchema } },
      required: true,
    },
  },
  responses: {
    200: json(MemberSchema, 'Updated'),
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    409: errorResponses[409],
    422: errorResponses[422],
  },
})

export const removeMemberRoute = createRoute({
  method: 'delete',
  path: '/members/{userId}',
  tags: ['Members'],
  summary: 'Remove a member and revoke their sessions in this workspace',
  security: bearerAuth,
  request: { params: MemberParamsSchema },
  responses: {
    204: { description: 'Removed' },
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    409: errorResponses[409],
  },
})
