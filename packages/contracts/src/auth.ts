import { createRoute, z } from '@hono/zod-openapi'
import { ROLES } from '@beacon/domain'
import { bearerAuth, errorResponses, IsoDateTime, json, Uuid } from './common'

export const SignInBodySchema = z
  .object({
    email: z.string().max(254).openapi({ example: 'sam@lumen.example' }),
    password: z.string().min(1).max(1024).openapi({ example: 'beacon-demo' }),
    organizationId: Uuid.optional(),
  })
  .openapi('SignInBody')

export const SignUpBodySchema = z
  .object({
    name: z.string().max(200).openapi({ example: 'Ada Park' }),
    email: z.string().max(254).openapi({ example: 'ada@lumen.example' }),
    password: z.string().max(1024).openapi({
      example: 'correct horse battery',
      description: 'At least 10 characters, and not the same as the email.',
    }),
    organizationName: z.string().max(200).openapi({ example: 'Lumen Labs' }),
  })
  .openapi('SignUpBody')

export const UserSchema = z
  .object({ id: Uuid, email: z.string(), name: z.string() })
  .openapi('User')

export const OrganizationSchema = z
  .object({ id: Uuid, name: z.string(), slug: z.string() })
  .openapi('Organization')

export const CurrentUserSchema = z
  .object({
    user: UserSchema,
    organization: OrganizationSchema,
    role: z.enum(ROLES),
  })
  .openapi('CurrentUser')

export const SessionSchema = CurrentUserSchema.extend({
  token: z
    .string()
    .openapi({ description: 'Bearer token. Send as `Authorization: Bearer <token>`.' }),
  expiresAt: IsoDateTime,
}).openapi('Session')

export const signInRoute = createRoute({
  method: 'post',
  path: '/auth/sign-in',
  tags: ['Auth'],
  summary: 'Exchange email and password for a bearer session token',
  request: {
    body: { content: { 'application/json': { schema: SignInBodySchema } }, required: true },
  },
  responses: {
    200: json(SessionSchema, 'Signed in'),
    401: errorResponses[401],
    422: errorResponses[422],
    429: errorResponses[429],
  },
})

export const signUpRoute = createRoute({
  method: 'post',
  path: '/auth/sign-up',
  tags: ['Auth'],
  summary: 'Create a user and a new workspace, and sign the user in as its owner',
  request: {
    body: { content: { 'application/json': { schema: SignUpBodySchema } }, required: true },
  },
  responses: {
    201: json(SessionSchema, 'Signed up and signed in'),
    409: errorResponses[409],
    422: errorResponses[422],
    429: errorResponses[429],
  },
})

export const currentUserRoute = createRoute({
  method: 'get',
  path: '/auth/me',
  tags: ['Auth'],
  summary: 'The signed-in user, workspace and role',
  security: bearerAuth,
  responses: { 200: json(CurrentUserSchema, 'Current user'), 401: errorResponses[401] },
})

export const signOutRoute = createRoute({
  method: 'post',
  path: '/auth/sign-out',
  tags: ['Auth'],
  summary: 'Revoke the current session',
  security: bearerAuth,
  responses: { 204: { description: 'Signed out' }, 401: errorResponses[401] },
})
