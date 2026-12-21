# 0007: SLA scan with a notification ledger, and the job queue port

**Status:** accepted

## Context

SLA state is derived from timestamps ([ADR 0004](0004-derived-sla-state.md)), so badges are always
current. Some SLA effects still have to happen exactly once: an event that says a ticket is at risk
or breached. Those effects need a periodic job. The job must also survive restarts and must not
double-emit when two server instances overlap. In the Service Worker, background work runs only
while the worker is alive.

## Decision

- **Job queue port.** `JobQueue` (`register`, `enqueue`, `schedule`, `start`, `stop`) lives in the
  application layer. The server implements it with pg-boss, which owns its own `pgboss` schema in the
  application database. The Service Worker implements it with timers.
- **Scan.** `sla.scan` runs every minute by default. It reads open tickets across tenants, which is a
  deliberate system-only exception to tenant scoping, and it is never reachable from a request.
  It emits one event per ticket, target and level, and records each one in `sla_notifications`
  in the same transaction. The events are published after the commit, as with every other event.
- **Level, not just target.** A target can emit `at_risk` and later `breached`. Each level is recorded
  separately, so the breach still fires after the warning.
- **Running targets only.** A completed target never warns, even when the reply was late. A target left
  open on a resolved or closed ticket is `paused` and never emits.
- **Plain minutes.** Targets are elapsed minutes from creation, around the clock. Business hours need a
  calendar model that is out of scope for this work package.

## Consequences

- Restarts and overlapping instances cannot repeat a notification: the primary key decides.
- The scan reads at most 500 open tickets per run, oldest first. A backlog beyond that is only
  reached as earlier tickets close. This is a known limitation; batching by cursor is the next step.
- pg-boss schedules are cron expressions, so on the server the interval must be whole minutes
  (1 to 59). The in-memory scheduler accepts any interval.
- The browser runs the scan only while the worker is alive, so a demo tab that stays closed emits no
  events. Badges are still correct, because they are derived on every read.
