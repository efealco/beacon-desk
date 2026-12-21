import type { AuditEventDto } from './api'

/** Human labels for every audit action. Unknown actions fall back to the raw name. */
export const ACTION_LABELS: Readonly<Record<string, string>> = {
  'ticket.created': 'Ticket created',
  'ticket.updated': 'Ticket changed',
  'ticket.message_added': 'Message added',
  'member.added': 'Member added',
  'member.updated': 'Member role changed',
  'member.removed': 'Member removed',
  'article.published': 'Article published',
  'article.updated': 'Article updated',
  'article.deleted': 'Article deleted',
  'sla.at_risk': 'SLA at risk',
  'sla.breached': 'SLA breached',
  'ai.suggestion_created': 'AI suggestion created',
  'ai.suggestion_decided': 'AI suggestion decided',
  'auth.signed_in': 'Signed in',
  'auth.signed_out': 'Signed out',
}

export const actionLabel = (action: string): string => ACTION_LABELS[action] ?? action

/**
 * Where the subject can be opened. Tickets and articles have pages; members are listed on
 * the members page; sessions and AI suggestions have no page of their own.
 */
export function subjectHref(
  event: Pick<AuditEventDto, 'subjectType' | 'subjectId'>,
): string | null {
  switch (event.subjectType) {
    case 'ticket':
      return event.subjectId ? `/tickets/${event.subjectId}` : null
    case 'article':
      return event.subjectId ? `/knowledge/${event.subjectId}` : null
    case 'member':
      return '/members'
    case 'session':
    case 'ai_suggestion':
      return null
  }
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** "5 minutes ago", "2 hours ago", "3 days ago". Measured from `now`, so tests can pin it. */
export function relativeAge(iso: string, now: Date = new Date()): string {
  const minutes = Math.round((new Date(iso).getTime() - now.getTime()) / 60_000)
  if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 48) return relative.format(hours, 'hour')
  return relative.format(Math.round(hours / 24), 'day')
}
