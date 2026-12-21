# Architecture decision records

Short records of decisions that shape the codebase: context, the decision, and its consequences.
Add one when a choice is hard to reverse or surprising to a newcomer. Number them sequentially.

| ADR                                             | Decision                                                      |
| ----------------------------------------------- | ------------------------------------------------------------- |
| [0001](0001-one-backend-two-runtimes.md)        | One backend codebase, two runtimes (Node and Service Worker)  |
| [0002](0002-hexagonal-workspaces.md)            | Hexagonal architecture enforced by workspace packages         |
| [0003](0003-bearer-token-sessions.md)           | Opaque bearer-token sessions instead of cookies               |
| [0004](0004-derived-sla-state.md)               | SLA state is derived, not stored                              |
| [0005](0005-postgres-full-text-search.md)       | Knowledge-base retrieval with PostgreSQL full-text search     |
| [0006](0006-ai-suggestions-require-approval.md) | AI output is a suggestion a human approves                    |
| [0007](0007-sla-scan-and-notifications.md)      | SLA scan with a notification ledger, and the job queue port   |
| [0008](0008-ai-provider-and-failures.md)        | AI provider selection, key handling and failure kinds         |
| [0009](0009-article-bodies-are-plain-text.md)   | Article bodies and search snippets render as text, never HTML |
| [0010](0010-audit-recording.md)                 | Audit events recorded by a bus subscriber after commit        |
| [0011](0011-sign-in-rate-limiting.md)           | Sign-in limits in the API layer, keyed by IP and email        |
| [0012](0012-api-reference-without-scalar.md)    | The API reference is a small self-made view, not Scalar       |
| [0013](0013-analytics-aggregates.md)            | Analytics figures are SQL aggregates with explicit SLA rules  |
