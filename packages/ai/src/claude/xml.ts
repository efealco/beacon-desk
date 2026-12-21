/**
 * Wraps untrusted text in a tag. Angle brackets and ampersands are escaped, so the text
 * cannot open or close a tag and a customer cannot break out of the data block.
 */
export function wrapUntrusted(
  tag: string,
  text: string,
  attributes: Record<string, string> = {},
): string {
  return element(tag, attributes, escapeText(text))
}

/**
 * Wraps already-built markup (our own structure, not user text) in a tag. Never pass raw
 * customer text as `children`; use `wrapUntrusted` for that.
 */
export function element(tag: string, attributes: Record<string, string>, children: string): string {
  const attrs = Object.entries(attributes)
    .map(([name, value]) => ` ${name}="${escapeText(value).replace(/"/g, '&quot;')}"`)
    .join('')
  return `<${tag}${attrs}>${children}</${tag}>`
}

const ESCAPES: Record<string, string> = { '<': '&lt;', '>': '&gt;', '&': '&amp;' }
const escapeText = (text: string): string => text.replace(/[<>&]/g, (char) => ESCAPES[char] ?? char)
