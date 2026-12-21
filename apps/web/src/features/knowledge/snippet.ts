/** One run of a search snippet: plain text, or text the search engine matched. */
export interface SnippetPart {
  readonly text: string
  readonly highlighted: boolean
}

const MARK_PATTERN = /(<mark>|<\/mark>)/

/**
 * Splits an API snippet on `<mark>` and `</mark>` into text runs. The API promises that
 * the only markup in a snippet is those two tags; everything else is data and is returned
 * as text, so React escapes it. Never convert a snippet to HTML.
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
      parts.push({ text: piece, highlighted })
    }
  }
  return parts
}
