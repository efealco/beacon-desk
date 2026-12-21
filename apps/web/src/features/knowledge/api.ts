import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from '@beacon/contracts'
import type {
  ArticleHitSchema,
  ArticleSchema,
  CreateArticleBodySchema,
  UpdateArticleBodySchema,
} from '@beacon/contracts'
import { api, unwrap } from '../../shared/api/client'

export type ArticleDto = z.infer<typeof ArticleSchema>
export type ArticleHitDto = z.infer<typeof ArticleHitSchema>
export type CreateArticleBody = z.infer<typeof CreateArticleBodySchema>
export type UpdateArticleBody = z.infer<typeof UpdateArticleBodySchema>

/** Query-key factory for the knowledge feature. */
export const knowledgeKeys = {
  all: ['knowledge'] as const,
  list: (q: string | undefined) => [...knowledgeKeys.all, 'list', q ?? ''] as const,
  detail: (id: string) => [...knowledgeKeys.all, 'detail', id] as const,
}

/** Searches (ranked, with snippets) when `q` is set, otherwise lists newest first. */
export function useArticles(q: string | undefined) {
  return useQuery({
    queryKey: knowledgeKeys.list(q),
    queryFn: () => unwrap(api.knowledge.articles.$get({ query: q ? { q } : {} })),
  })
}

export function useArticle(id: string) {
  return useQuery({
    queryKey: knowledgeKeys.detail(id),
    queryFn: () => unwrap(api.knowledge.articles[':id'].$get({ param: { id } })),
  })
}

export function useSaveArticle(id?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateArticleBody | UpdateArticleBody) =>
      id
        ? unwrap(api.knowledge.articles[':id'].$patch({ param: { id }, json: body }))
        : unwrap(api.knowledge.articles.$post({ json: body as CreateArticleBody })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: knowledgeKeys.all }),
  })
}

export function useDeleteArticle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unwrap(api.knowledge.articles[':id'].$delete({ param: { id } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: knowledgeKeys.all }),
  })
}
