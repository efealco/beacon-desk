# 0012: The API reference is a small self-made view, not Scalar

**Status:** accepted

## Context

The demo should show the live OpenAPI document at `/api-docs`, with the reference built from the same
`/api/openapi.json` the Service Worker serves. Scalar is the reference widget the spec named. Built into
the web app with its React wrapper, its lazy chunk alone was about 4 MB raw and 1.2 MB gzip. That chunk
pulls in Vue, a Markdown renderer, a code editor and an AI drawer, most of which the page never uses. It
also ships telemetry and proxy settings that must be switched off by configuration.

## Decision

- The route is a TanStack lazy route. Its code is one chunk of about 4.6 kB raw (1.8 kB gzip).
- The page groups the operations of `/api/openapi.json` by their first tag and renders each operation as
  a native `<details>` element. It shows the method, path, summary, bearer requirement, parameters,
  request body media types and responses.
- The data comes from the same origin through `fetchJson` (`shared/api/client.ts`). The page makes no
  third-party request, and no script comes from a CDN.
- "Try it" is not offered. Requests with a bearer token already run in the app, and a reference page
  should not hold tokens.

## Consequences

- The reference is less complete than Scalar: no try-it panel, no schema browser, no search. The
  operation list, parameters and responses cover what a reviewer needs to read the API.
- The page chunk is about 0.1% of the size of the Scalar chunk, so the demo keeps its budget and the page
  loads instantly on the static host.
- If interactive requests become important, revisit this decision and measure the full bundle first.
  The rendering lives in `features/api-docs/` and `openapi.ts`, so swapping the view is local.
- `openapi.test.ts` covers the grouping and the document checks that the page depends on.
