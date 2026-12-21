import { OpenAPIHono } from '@hono/zod-openapi'
import { problem } from './problem'
import type { ApiEnv } from './env'

/**
 * Every router is created here so request validation failures render as problem+json
 * the same way everywhere.
 */
export const createRouter = () =>
  new OpenAPIHono<ApiEnv>({
    defaultHook: (result) => {
      if (!result.success) {
        return problem(422, 'request.invalid', 'The request is invalid.', {
          issues: result.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        })
      }
    },
  })
