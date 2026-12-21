# 0008: AI provider selection, key handling and failure classification

**Status:** accepted

## Context

WP-4 adds Claude to the helpdesk. Three choices are hard to reverse and surprising to a newcomer:

- The demo runs on GitHub Pages with no server, so a visitor's own key has to reach the model
  from the browser runtime.
- A model response can be unusable in several ways: a refusal, a truncated answer, or output
  that does not match the schema. Credential, quota and network failures are different.
- Drafts are grounded in knowledge-base search. Full-text search with `websearch_to_tsquery`
  requires every word to match, so a conversational ticket matches nothing.

## Decision

- **Provider resolver.** The application depends on an `AiProvider` port that is asked for the
  active adapter on every call. `SwitchableAiProvider` in `@beacon/ai` starts in demo mode and
  switches to Claude when a key is set. The server sets the key from `ANTHROPIC_API_KEY` at
  start-up. The browser worker receives it by `postMessage`.
- **Browser keys.** The key stays in the Service Worker's memory. It is never written to
  IndexedDB, storage or logs, and the status endpoint never returns it. Only the browser
  runtime passes `dangerouslyAllowBrowser` to the SDK, and only for a key the visitor typed.
- **Failure classification.** Output-level failures (`refused`, `max_tokens`,
  `invalid_output`) still produce a response, so they are stored as `failed` suggestions with
  their usage. They are visible and cannot be accepted. Credential, quota and connection
  failures store nothing and surface as `422 ai.auth_failed` or `503` (`ai.rate_limited`,
  `ai.unavailable`), because the remedy is outside the request.
- **Grounding.** The drafter searches published articles only, with the distinct words of the
  ticket joined by `OR` and ranked by the database. Citations must name an article that was
  given to the model; the stored title replaces whatever the model wrote. Internal notes are
  never sent to the model.
- **Injection.** Ticket and article text is wrapped in tags with angle brackets escaped, and
  the system prompt says it is data.

## Consequences

- A visitor's key is usable only in the tab's worker and disappears when the worker restarts.
  The UI says so.
- Failed model output is visible in the ticket's suggestion list, which gives agents a reason
  when nothing is suggested.
- `503` is a new error kind for upstream dependencies. Other modules that call external
  services should use it rather than a validation error.
- The usage log counts cache traffic as input tokens, so the cost estimate errs high.
