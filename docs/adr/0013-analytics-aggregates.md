# 0013: Analytics figures are SQL aggregates with explicit SLA outcome rules

**Status:** accepted

## Context

The owner and admin dashboard shows volume, medians, SLA compliance, backlog and AI usage. These
numbers must be correct on both runtimes (Node with PostgreSQL 17, and PGlite in the Service Worker),
and they must agree with the SLA states that agents see on each ticket (ADR 0004). Loading every ticket
into memory to count it would not scale, and two implementations of the same arithmetic can drift apart.

## Decision

- **Aggregates in SQL.** Every figure is one query in `packages/db/src/repositories/analytics-repository.ts`.
  Daily buckets use `generate_series` so empty days count as zero. Medians use `percentile_cont(0.5)`
  over minutes between timestamps. Every statement filters by `organization_id` and the window.
- **UTC days.** A day is a UTC calendar day, so the SQL, the domain range rule and the browser agree.
  The window is half-open in instants: `[from 00:00Z, to+1 00:00Z)`.
- **Policies come from the application.** The use case resolves each priority with `loadPolicyTable`, which
  fills missing rows with the domain defaults. The values are passed to SQL as a `VALUES` list. Defaults
  therefore live in one place, `DEFAULT_SLA_TARGETS`.
- **SLA compliance counts only known outcomes.** A target is _met_ when its milestone came by the due instant,
  and _breached_ when it came later or when it is still missing past the due instant on a ticket that is not
  resolved or closed. Running tickets that are not yet due, and paused targets (resolved or closed without a
  reply), are not measured. The rate is `met / (met + breached)`, or null when nothing is measured. This is
  exactly the domain `slaStatus` rule, so a ticket shows the same state on its badge and in the dashboard.
- **Acceptance rate** is `accepted / (accepted + rejected)`. Pending and failed suggestions are not decisions.
- **Backlog is a snapshot.** Current counts per status across the organization, not limited to the window, and
  labelled that way in the UI.
- **Rates are computed outside SQL,** in `compliance` and `acceptanceRate` in the domain, so the rules are
  unit-tested and identical for both readers.
- **Two readers, one set of rules.** The in-memory reader (`packages/application/src/testing/in-memory-analytics.ts`)
  uses the domain `slaStatus` and a linear-interpolation median that matches `percentile_cont`. A PGlite test
  runs 120 generated tickets through both readers and requires equal results.

## Consequences

- Adding a figure means one query and one field in the overview, with a test on both readers.
- SQL and TypeScript must agree on the SLA rules. Changing the domain rule means changing the SQL too, and the
  parity test will fail until both move.
- The demo seed's AI usage rows use the demo provider label with list-price cost estimates. They are sample
  history, not billed calls.
