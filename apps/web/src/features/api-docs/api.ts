import { useQuery } from '@tanstack/react-query'
import { fetchJson } from '../../shared/api/client'
import { API_BASE_URL } from '../../runtime/backend'
import { isOpenApiDocument, type OpenApiDocument } from './openapi'

export const apiDocsKeys = { document: ['api-docs', 'openapi'] as const }

/** The live OpenAPI document. The Service Worker answers it in the demo. */
export function useOpenApiDocument() {
  return useQuery({
    queryKey: apiDocsKeys.document,
    queryFn: async (): Promise<OpenApiDocument> => {
      const body = await fetchJson<unknown>(`${API_BASE_URL}/openapi.json`)
      if (!isOpenApiDocument(body)) throw new Error('The API did not return an OpenAPI document.')
      return body
    },
    staleTime: Infinity,
    retry: false,
  })
}
