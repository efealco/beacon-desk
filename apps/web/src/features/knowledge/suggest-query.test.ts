import { describe, expect, it } from 'vitest'
import { buildSuggestionQuery } from './suggest-query'

describe('buildSuggestionQuery', () => {
  it('ORs the meaningful words of a subject', () => {
    expect(buildSuggestionQuery('webhook payment failed')).toBe('webhook or payment or failed')
  })

  it('drops short words, stopwords and punctuation', () => {
    expect(buildSuggestionQuery('How do I get a refund for the 2nd order?')).toBe(
      'get or refund or 2nd or order',
    )
  })

  it('lowercases and removes duplicates', () => {
    expect(buildSuggestionQuery('Refund REFUND refund!')).toBe('refund')
  })

  it('cannot inject search operators', () => {
    expect(buildSuggestionQuery('-secret "exact phrase" (x) | ! & :*')).toBe(
      'secret or exact or phrase',
    )
  })

  it('returns undefined when nothing meaningful is left', () => {
    expect(buildSuggestionQuery('a to the')).toBeUndefined()
    expect(buildSuggestionQuery('   ')).toBeUndefined()
  })

  it('keeps non-ASCII letters', () => {
    expect(buildSuggestionQuery('Rückerstattung für Bestellung')).toBe(
      'rückerstattung or für or bestellung',
    )
  })
})
