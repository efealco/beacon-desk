# 0009: Article bodies render as plain text, never as HTML

**Status:** accepted

## Context

Knowledge articles are written in markdown, and search snippets carry `<mark>` highlights from
full-text search. Rendering either as HTML would put a markup parser and a sanitizer on the
critical path of every article view. A missed escape there is a stored XSS in the help center.

## Decision

- **Snippets** are split on `<mark>` and `</mark>` into text runs and rendered as text plus `<mark>`
  elements (`features/knowledge/snippet.ts`). Nothing in a snippet is ever inserted as raw HTML.
- **Article bodies** are shown as plain text with preserved line breaks (`whitespace-pre-wrap`).
  No markdown parser is bundled, so there is no HTML path. Authors write paragraphs separated by
  blank lines.
- No `dangerouslySetInnerHTML` anywhere in `apps/web`.

## Consequences

- No new dependency and no sanitizer to maintain. The XSS surface is zero by construction.
- Authors cannot use headings, lists or links in articles yet. If that is needed, add a markdown
  renderer that escapes HTML (for example `react-markdown` without `rehype-raw`) in a follow-up ADR.
- Tests in `SnippetText.test.tsx` prove that hostile snippets render as text and create no elements.
