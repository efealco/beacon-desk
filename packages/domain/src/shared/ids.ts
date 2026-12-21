/**
 * Branded identifiers. They are plain strings at runtime, but the type system stops a
 * `UserId` from being passed where a `TicketId` is expected.
 *
 * Create them only at trust boundaries (repositories, API input parsing, id generators)
 * with the `as*` helpers below.
 */
declare const brand: unique symbol
export type Brand<T, Name extends string> = T & { readonly [brand]: Name }

export type OrganizationId = Brand<string, 'OrganizationId'>
export type UserId = Brand<string, 'UserId'>
export type SessionId = Brand<string, 'SessionId'>
export type TicketId = Brand<string, 'TicketId'>
export type TicketMessageId = Brand<string, 'TicketMessageId'>
export type ArticleId = Brand<string, 'ArticleId'>
export type AiSuggestionId = Brand<string, 'AiSuggestionId'>
export type AuditEventId = Brand<string, 'AuditEventId'>

export const asOrganizationId = (value: string): OrganizationId => value as OrganizationId
export const asUserId = (value: string): UserId => value as UserId
export const asSessionId = (value: string): SessionId => value as SessionId
export const asTicketId = (value: string): TicketId => value as TicketId
export const asTicketMessageId = (value: string): TicketMessageId => value as TicketMessageId
export const asArticleId = (value: string): ArticleId => value as ArticleId
export const asAiSuggestionId = (value: string): AiSuggestionId => value as AiSuggestionId
export const asAuditEventId = (value: string): AuditEventId => value as AuditEventId
