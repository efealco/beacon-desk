import { can } from '../identity/permissions'
import type { Actor } from '../identity/actor'
import { isStaff } from '../identity/role'
import type { KnowledgeArticle } from './article'

/**
 * Resource-level read rule: staff read every article in their organization, including
 * drafts; requesters read only published articles.
 */
export function canReadArticle(actor: Actor, article: KnowledgeArticle): boolean {
  if (article.organizationId !== actor.organizationId) return false
  if (!can(actor, 'knowledge:read')) return false
  return isStaff(actor.role) || article.status === 'published'
}
