import { describe, expect, it } from 'vitest'
import { groupOperations, isOpenApiDocument } from './openapi'

const doc = {
  openapi: '3.1.0',
  info: { title: 'Beacon Desk API', version: '1' },
  paths: {
    '/api/tickets': {
      get: {
        tags: ['Tickets'],
        summary: 'List tickets',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' } },
      },
      post: {
        tags: ['Tickets'],
        summary: 'Create a ticket',
        requestBody: { content: { 'application/json': {} } },
        responses: { '201': { description: 'Created' } },
      },
    },
    '/api/health': {
      get: { summary: 'Health', responses: { '200': { description: 'OK' } } },
    },
  },
}

describe('isOpenApiDocument', () => {
  it('accepts a document with a version and paths', () => {
    expect(isOpenApiDocument(doc)).toBe(true)
  })

  it('rejects anything else', () => {
    expect(isOpenApiDocument(null)).toBe(false)
    expect(isOpenApiDocument({ paths: {} })).toBe(false)
  })
})

describe('groupOperations', () => {
  it('groups operations by their first tag, in document order', () => {
    const groups = groupOperations(doc)
    expect(groups.map((group) => group.tag)).toEqual(['Tickets', 'Other'])
    expect(groups[0]?.operations.map((op) => `${op.method} ${op.path}`)).toEqual([
      'GET /api/tickets',
      'POST /api/tickets',
    ])
  })

  it('marks secured operations and lists request body media types and responses', () => {
    const [tickets] = groupOperations(doc)
    const [list, create] = tickets?.operations ?? []
    expect(list?.secured).toBe(true)
    expect(list?.responses).toEqual([{ status: '200', description: 'OK' }])
    expect(create?.secured).toBe(false)
    expect(create?.requestBodyTypes).toEqual(['application/json'])
  })
})
