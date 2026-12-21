import { parseSnippet } from './snippet'

/** Renders an API search snippet. Highlights come from <mark> tags; all other text is escaped. */
export function SnippetText({ snippet }: { readonly snippet: string }) {
  return (
    <>
      {parseSnippet(snippet).map((part, index) =>
        part.highlighted ? (
          <mark key={index} className="rounded-sm bg-accent-subtle px-0.5 text-fg">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  )
}
