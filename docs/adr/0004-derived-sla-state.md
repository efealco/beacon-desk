# 0004: SLA state is derived, not stored

**Status:** accepted

## Context

SLA status (on track / at risk / breached) changes with the passage of time, not only with
writes. Storing it requires a job to keep it fresh. In the browser runtime, background work only
runs while the Service Worker is alive.

## Decision

SLA status is computed by a pure domain function from the ticket timestamps, the policy and
`now`. Jobs are used only for side effects that must happen once, such as emitting
`sla.breached` events.

## Consequences

- SLA badges are always correct when read, in both runtimes, even if no job has run.
- Analytics can recompute historical compliance.
- Filtering or sorting by SLA status is done with SQL expressions over the same timestamps.
