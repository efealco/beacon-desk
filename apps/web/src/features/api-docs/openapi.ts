/** The slice of an OpenAPI 3.1 document the reference page reads. */
export interface OpenApiDocument {
  readonly openapi: string
  readonly info: { readonly title: string; readonly version: string; readonly description?: string }
  readonly paths: Readonly<Record<string, Readonly<Record<string, unknown>>>>
}

export interface OpenApiParameter {
  readonly name: string
  readonly in: string
  readonly required?: boolean
  readonly description?: string
}

export interface OpenApiOperation {
  readonly method: string
  readonly path: string
  readonly tag: string
  readonly summary: string
  readonly description?: string
  readonly secured: boolean
  readonly parameters: readonly OpenApiParameter[]
  readonly requestBodyTypes: readonly string[]
  readonly responses: readonly { readonly status: string; readonly description: string }[]
}

export interface OpenApiGroup {
  readonly tag: string
  readonly operations: readonly OpenApiOperation[]
}

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options'] as const

/** Only the object shape is checked here: the document comes from the same origin. */
export function isOpenApiDocument(value: unknown): value is OpenApiDocument {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<OpenApiDocument>
  return typeof candidate.openapi === 'string' && typeof candidate.paths === 'object'
}

/** Flattens `paths` into operations and groups them by their first tag, in document order. */
export function groupOperations(doc: OpenApiDocument): OpenApiGroup[] {
  const groups = new Map<string, OpenApiOperation[]>()
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of HTTP_METHODS) {
      const raw = item[method] as Record<string, unknown> | undefined
      if (!raw) continue
      const operation = toOperation(method, path, raw)
      const list = groups.get(operation.tag) ?? []
      list.push(operation)
      groups.set(operation.tag, list)
    }
  }
  return [...groups].map(([tag, operations]) => ({ tag, operations }))
}

function toOperation(method: string, path: string, raw: Record<string, unknown>): OpenApiOperation {
  const tags = Array.isArray(raw.tags) ? (raw.tags as unknown[]) : []
  const tag = typeof tags[0] === 'string' ? tags[0] : 'Other'
  const parameters = Array.isArray(raw.parameters) ? (raw.parameters as OpenApiParameter[]) : []
  const body = raw.requestBody as { content?: Record<string, unknown> } | undefined
  return {
    method: method.toUpperCase(),
    path,
    tag,
    summary: typeof raw.summary === 'string' ? raw.summary : path,
    description: typeof raw.description === 'string' ? raw.description : undefined,
    secured: Array.isArray(raw.security) && raw.security.length > 0,
    parameters,
    requestBodyTypes: Object.keys(body?.content ?? {}),
    responses: Object.entries(
      (raw.responses ?? {}) as Record<string, { description?: string }>,
    ).map(([status, response]) => ({ status, description: response.description ?? '' })),
  }
}
