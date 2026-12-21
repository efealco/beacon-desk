/**
 * Resolves a display name for a message author. The messages API returns only `authorId`,
 * so names come from what the page already knows, in this order:
 * the signed-in user, the member list (staff only), then the role implied by the ticket.
 */
export function resolveAuthorName({
  authorId,
  requesterId,
  selfId,
  selfName,
  memberNames,
}: {
  readonly authorId: string
  readonly requesterId: string
  readonly selfId: string | undefined
  readonly selfName: string | undefined
  readonly memberNames: ReadonlyMap<string, string>
}): string {
  if (authorId === selfId && selfName) return selfName
  const member = memberNames.get(authorId)
  if (member) return member
  return authorId === requesterId ? 'Requester' : 'Agent'
}
