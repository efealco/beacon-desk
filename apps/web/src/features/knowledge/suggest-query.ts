/**
 * Words that carry no topic. Dropped before a suggestion query is built.
 * Keep this list short: it only has to remove filler, not understand language.
 */
const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'are',
  'was',
  'were',
  'has',
  'have',
  'had',
  'not',
  'can',
  'cannot',
  'could',
  'would',
  'should',
  'will',
  'why',
  'how',
  'what',
  'when',
  'where',
  'who',
  'which',
  'but',
  'our',
  'your',
  'you',
  'my',
  'me',
  'its',
  'any',
  'some',
  'there',
  'here',
  'just',
  'please',
  'help',
  'issue',
  'problem',
])

const MIN_WORD_LENGTH = 3

/**
 * Turns a free-text subject into a full-text query for the knowledge search. The API
 * ANDs the words of a plain query, so a long subject matches almost nothing. This keeps the
 * meaningful words and joins them with `or`, which websearch_to_tsquery understands.
 *
 * Only letters and digits survive, so no user text can add search operators (such as `-`
 * for negation or quotes for phrases). Returns undefined when no word is left.
 */
export function buildSuggestionQuery(subject: string): string | undefined {
  const words = subject
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= MIN_WORD_LENGTH && !STOPWORDS.has(word))
  const unique = [...new Set(words)]
  return unique.length > 0 ? unique.join(' or ') : undefined
}
