import type { ApplicationDependencies } from '../dependencies'
import { CreateArticle } from './create-article'
import { DeleteArticle } from './delete-article'
import { GetArticle } from './get-article'
import { SearchArticles } from './search-articles'
import { SearchPublishedArticles } from './search-published-articles'
import { UpdateArticle } from './update-article'

export const createKnowledgeModule = (deps: ApplicationDependencies) => ({
  create: new CreateArticle(deps),
  update: new UpdateArticle(deps),
  delete: new DeleteArticle(deps),
  get: new GetArticle(deps),
  search: new SearchArticles(deps),
  /** Port implementation for AI grounding (`KnowledgeSearch`). */
  groundingSearch: new SearchPublishedArticles(deps),
})

export type KnowledgeModule = ReturnType<typeof createKnowledgeModule>
