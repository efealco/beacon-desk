# 0010: Audit events are recorded by a bus subscriber after commit

**Status:** accepted

## Context

WP-10 adds an audit trail: every state change, plus sign-in and sign-out, is recorded for
owners and admins. Two designs were possible:

1. **Same transaction.** Each use case writes its audit row inside `uow.run`, so a change
   and its row commit together.
2. **Bus subscriber.** An `AuditRecorder` subscribes to every `AppEvent` and writes one row
   per event in its own transaction, after the change has committed.

The existing publish path is after commit: use cases call `events.publish` once `uow.run`
resolves. Design 1 would need every use case to write audit rows by hand, and nothing would
stop a future use case from forgetting one. Making the publish path transactional would
change the event contract for every module.

## Decision

Design 2. `startAuditRecorder(app, bus)` subscribes to every event in the same way
`startAutoTriage` does, and each composition root calls it once at start-up.

- **Exhaustive mapping.** `auditEntryFor(event)` is a `switch` over `AppEvent['type']` that
  ends in a `never` check, so an event without a mapping fails to compile.
- **Actor on every event.** `EventBase` now carries `actorId: UserId | null`. `null` marks
  system work (SLA scan, automatic triage). Sign-in and sign-out events were added to cover
  authentication.
- **Small payloads.** Rows hold ids, enums and changed field names. The domain rejects
  metadata keys that look like secrets or bodies, and the summaries are generated text.
- **Failures are logged, not propagated.** A failed write is logged and never rolls back
  the change.

## Consequences

- **Gap on crash.** If the process dies between a commit and its audit write, that row is
  lost. The API cannot promise "no change without its audit row". Closing the gap needs an
  outbox table written in the same transaction, which is a later change.
- **Ordering.** Rows are ordered by `occurred_at` (the event time), not by insert time, so the
  trail stays correct even if writes finish out of order.
- **Demo.** The browser runtime records the same rows, so the demo shows a real trail.
