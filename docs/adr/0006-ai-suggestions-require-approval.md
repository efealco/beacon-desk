# 0006: AI output is a suggestion a human approves

**Status:** accepted

## Context

AI triage and reply drafts are useful but fallible. Letting a model change ticket priority or
email a customer directly would make its mistakes customer-visible.

## Decision

- **Suggestions only.** AI never mutates domain state directly. It writes an `ai_suggestion` (`pending`).
- **Approval path.** An agent accepts, edits or rejects it. Accepting runs the normal use case, with normal authorization and events, attributed to the agent.
- **Structured, validated output.** Model output must match a zod schema. Invalid output is recorded as a failed suggestion, never applied.
- **Usage log.** Every call records model, token usage, latency and estimated cost in `ai_usage`.

## Consequences

- A clear audit trail: who accepted what the model proposed.
- The acceptance rate becomes a product metric for the analytics dashboard.
- One extra click for agents. That is the intended trade-off.
