const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char)

const MARK_TAG = /(<mark>|<\/mark>)/

/**
 * Makes database-highlighted text safe to render as HTML. Only the exact `<mark>` and
 * `</mark>` tags survive; every other character is escaped, so article bodies cannot
 * inject markup. Literal "<mark>" text in an article is indistinguishable and harmless.
 */
export function sanitizeSnippet(highlighted: string): string {
  return highlighted
    .split(MARK_TAG)
    .map((part) => (part === '<mark>' || part === '</mark>' ? part : escapeHtml(part)))
    .join('')
}
