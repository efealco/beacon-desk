/** One run of a search snippet: plain text, or text the search engine matched. */
export interface SnippetPart {
  readonly text: string
  readonly highlighted: boolean
}

const MARK_PATTERN = /(<mark>|<\/mark>)/

/** The API escapes these five characters in snippet text (see application/knowledge/snippet.ts). */
const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
}

/** Decodes the API's escaping back to plain text. React escapes it again when rendering. */
const decodeEntities = (text: string): string =>
  text.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity] ?? entity)

/**
 * Splits an API snippet on `<mark>` and `</mark>` into text runs. The API promises that
 * the only markup in a snippet is those two tags and that all other text is HTML-escaped;
 * the escaping is decoded and the result returned as text, so React escapes it. Never
 * convert a snippet to HTML.
 */
export function parseSnippet(snippet: string): SnippetPart[] {
  const parts: SnippetPart[] = []
  let highlighted = false
  for (const piece of snippet.split(MARK_PATTERN)) {
    if (piece === '<mark>') {
      highlighted = true
    } else if (piece === '</mark>') {
      highlighted = false
    } else if (piece !== '') {
      parts.push({ text: decodeEntities(piece), highlighted })
    }
  }
  return parts
}
