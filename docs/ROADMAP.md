# Roadmap and work packages

Work is split into **work packages (WPs)** with explicit file ownership, so several
contributors can work in parallel without editing the same files. WPs in the same wave are
independent. A later wave builds on the merged result of the previous one.

Status: ✅ done · 🔨 in progress · ⏳ planned

## Wave 0: foundation ✅

Done by the architect.

- Monorepo, tooling, CI/CD, Docker.
- Both runtimes: Node, and the Service Worker with PGlite.
- Identity: sign-in, sessions, sign-out, current user.
- Reference module **tickets**: create, list and get through every layer.
- Docs and ADRs.

## Wave 1: core modules (parallel)

### WP-1 · Ticket workflow ✅

_Owner area: the tickets module in every layer._

Features:

- **Conversation.** `ticket_messages` (public reply / internal note, author, body, createdAt).
  - Requesters post public replies only, on their own tickets.
  - Internal notes are never visible to requesters.
- **Ticket changes.** Change status (lifecycle), priority and assignee (assignee must be a staff member of the org).
- **Response timestamps.** The ticket gains `firstResponseAt` (first public staff reply) and `resolvedAt`.
- **List filters.** `assignee=me|unassigned|<id>`, `status`, `priority`, and `q` (subject/description search).
- **Events.** `ticket.updated` and `ticket.message_added`.
- **Endpoints**:
  - `PATCH /api/tickets/{id}`
  - `GET /api/tickets/{id}/messages`
  - `POST /api/tickets/{id}/messages`
- **Seed.** Seed conversations for the demo tickets.

Files: everything named `tickets` / `ticket-*` under `packages/*/src`, plus `db/src/seed/demo-data.ts`.

### WP-3 · Knowledge base ✅

_Owner area: the `knowledge` module._

- **Articles.** `knowledge_articles`: title, body (markdown), status (draft/published), tags, author, timestamps.
- **Full-text search.** PostgreSQL FTS only ([ADR 0005](adr/0005-postgres-full-text-search.md)): a generated `tsvector` column with weights (title A, tags B, body C) and a GIN index.
  - Query with `websearch_to_tsquery`, rank with `ts_rank`, and build snippets with `ts_headline`.
- **Permissions.** `knowledge:manage` for create, update, publish and delete. Requesters read published articles only.
- **Endpoints**:
  - `GET /api/knowledge/articles?q=`
  - `GET /api/knowledge/articles/{id}`
  - `POST /api/knowledge/articles`
  - `PATCH /api/knowledge/articles/{id}`
  - `DELETE /api/knowledge/articles/{id}`
- **Seed.** About 8 realistic articles that answer the demo tickets (payments, webhooks, exports, roles…).

### WP-5 · Workspace and members ✅

_Owner area: the `members` module and identity sign-up._

- **Sign-up.** `POST /api/auth/sign-up` creates a user, a new organization and an owner membership, and returns a session.
- **Members.** List members; add a member (name, email, role, initial password); change a role; remove a member.
- **Invariants.** An organization always keeps at least one owner. Members cannot remove themselves. Only owners can create owners.
- **Events.** `member.added`, `member.updated` and `member.removed`.
- **Endpoints.** `/api/members` (GET, POST), `/api/members/{userId}` (PATCH, DELETE).

### WP-6 · Realtime updates ✅

_Owner area: `api/src/routes/events.ts`, `web/src/shared/realtime/`._

- **Stream.** `GET /api/events/stream`: Server-Sent Events of `AppEvent`s for the actor's organization.
  - Staff only; requesters receive keep-alives only.
  - Keep-alive comment every 15 s.
  - Works in both runtimes, including streaming `Response`s from the Service Worker.
- **Wiring.** `createApi` receives an `EventSubscriber`, and both composition roots pass their bus.
- **Web hook.** `useLiveUpdates()` reads the stream with `fetch` (so it can send the `Authorization` header), reconnects with backoff, and invalidates TanStack Query keys through an event→keys registry that features extend.

### WP-7 · Frontend foundation ✅

_Owner area: `apps/web/src/shared/ui/`, `app/AppShell.tsx`, `styles.css`, `features/about/`._

- **Design system.** Card, Dialog, Select, Tabs, Skeleton, EmptyState, Toast, Avatar, Kbd, Tooltip and DropdownMenu.
- **Themes.** Light and dark through semantic tokens, with a theme toggle.
- **Shell.** A responsive app shell: sidebar navigation, workspace badge and user menu.
- **"How this demo works" page.** Explains the in-browser backend with an architecture diagram and live stats from `/api/health`. This is the portfolio story.
- **Boot and error screens.** A polished boot splash (cold start of PGlite), a 404 page and a global error boundary.

## Wave 2: product features (after wave 1 merges)

### WP-2 · SLA policies and background jobs ✅

- **Policies.** `sla_policies` holds one row per organization and priority: the first response and resolution targets, in elapsed minutes. Defaults are created at sign-up and seeded for the demo workspace: urgent 30 min and 4 h, high 2 h and 1 d, normal 8 h and 3 d, low 24 h and 7 d. Business hours are out of scope.
- **SLA state.** Derived, never stored ([ADR 0004](adr/0004-derived-sla-state.md)). The pure domain function `slaStatus(ticket, policy, now)` returns a state for each target. `at_risk` means less than 25% of the target is left. A completed target is `met` or `breached`. A target left open on a resolved or closed ticket is `paused`. See [ADR 0007](adr/0007-sla-scan-and-notifications.md).
  - Every ticket response carries `sla`, computed in the application layer by `ListTickets`, `GetTicket`, `CreateTicket` and `UpdateTicket`.
- **Job queue.** The `JobQueue` port has two implementations. The server uses pg-boss, which runs the `sla.scan` cron once per minute across instances. The Service Worker uses an in-memory timer scheduler that runs only while the worker is alive. `SLA_SCAN_INTERVAL_SECONDS` configures the interval on the server.
- **Notifications.** `sla.scan` emits `sla.at_risk` and `sla.breached` once per ticket, target and level. The `sla_notifications` table, with its primary key, records what was emitted.
- **Admin endpoint.** `GET /api/sla/policies` is readable by staff. `PUT /api/sla/policies` replaces the whole table and requires `sla:manage` (owner and admin).
- **Web.** `SlaBadge` in the ticket list, `SlaTimers` for a ticket side panel, a toast on `sla.breached`, and the owner and admin page at `/settings/sla`.

### WP-4 · AI assistance ✅

_Owner area: the `ai` module, `packages/ai`, `apps/web/src/features/ai/`._

- **Ports and adapters.** `TicketTriager` and `ReplyDrafter` ports, with an `AiProvider` that the runtime can switch at runtime. `ClaudeTicketTriager` and `ClaudeReplyDrafter` use structured outputs (zod) with the server-side refusal fallback. Deterministic `DemoTicketTriager` and `DemoReplyDrafter` work without a key and are labelled `demo`.
- **Grounding.** Drafts search published articles only. Citations must name an article the model was given, and the stored title is used.
- **Approval.** `ai_suggestions` (`pending`, `accepted`, `rejected`, `failed`). Accepting triage sets the priority and accepting a reply posts it as a public message, both through the normal use cases. Each suggestion is decided once.
- **Usage log.** `ai_usage` records kind, provider, model, tokens, latency and estimated cost for every call that returns a response. Owners and admins see totals.
- **Keys.** The server reads `ANTHROPIC_API_KEY`. In the demo, a visitor may paste their own key. It is sent to the service worker and kept in memory only.
- **Triggers.** `startAutoTriage` runs triage after each `ticket.created`, in the background.
- **Endpoints.** `/api/ai/tickets/{id}/triage` and `/draft` (POST), `/api/ai/tickets/{id}/suggestions` (GET), `/api/ai/suggestions/{id}/accept` and `/reject` (POST), `/api/ai/usage` (GET), `/api/ai/status` (GET).
- **Web.** `AiSuggestionsPanel` (triage and reply cards with accept, edit-then-accept and reject), `AiKeyDialog`, and an admin usage card, on an `/ai` workbench page. The ticket page is WP-8's to place the panel on.
- **Decisions.** [ADR 0006](adr/0006-ai-suggestions-require-approval.md) and [ADR 0008](adr/0008-ai-provider-and-failures.md).

### WP-8 · Agent workspace UI ✅

- **Inbox.** Saved views (My tickets, Unassigned, Urgent, All), filters, search and keyboard navigation.
- **Ticket detail.** Conversation, internal notes, side panel (requester, status, priority, assignee, SLA timers) and AI suggestion cards.
- **Requester portal.** My tickets, new ticket, and knowledge-base search before submitting.
- **Admin pages.** Knowledge base and members pages.

Shipped: the inbox at `/tickets` (saved views, filters and debounced search in the URL, `j`/`k`/`Enter`/`/`/`c`
shortcuts, skeletons and empty states); ticket detail at `/tickets/$ticketId` (timeline with visually distinct
internal notes, Reply and Internal note composer, status, priority and assignee controls with optimistic update
and rollback, requester and timestamps, and a `TicketDetailExtensions` slot for SLA and AI panels); requester
"My requests" and `/requests/new` with knowledge base suggestions; knowledge base and help center at
`/knowledge` and `/knowledge/$articleId` (safe snippets, plain-text bodies, create, edit, publish and delete for
owners and admins, see ADR 0009); members admin at `/members`; sign-up at `/sign-up`; Jonas Weber demo persona;
role-based navigation.

Not yet done: the screenshot pass, markdown bodies, and paging beyond the first 100 tickets in the inbox.

### WP-9 · Analytics ✅

Owner and admin dashboard:

- Ticket volume.
- Median first response and resolution times.
- SLA compliance.
- Backlog by status.
- AI suggestion acceptance rate and spend.

All of it is computed with SQL aggregates behind one `analytics` module.

Shipped: the `analytics` module (`GetAnalyticsOverview`, behind the `AnalyticsReader` port, with a Drizzle
implementation in `packages/db/src/repositories/analytics-repository.ts` and an in-memory one for tests). The
window is a validated UTC range (`from`, `to`, default the last 30 days, at most 180). `GET /api/analytics/overview`
returns daily volume (zero-filled with `generate_series`), the current backlog by status, medians with
`percentile_cont`, SLA met and breached counts with compliance rates, and AI decisions, acceptance rate, tokens and
estimated cost. Owners and admins only (`analytics:read`). The `/analytics` page has KPI tiles, an accessible SVG
volume chart and backlog bars, a 7/30/90-day range selector kept in the URL, skeletons and empty states, live
refresh on `ticket.*` and `ai.*` events, and a nav entry for owners and admins. The demo seed adds about 40
historical tickets and a few AI suggestions and usage rows (`packages/db/src/seed/demo-history.ts`). See
[ADR 0013](adr/0013-analytics-aggregates.md).

Not yet done: per-agent breakdowns, exporting the figures, and comparing against the previous period.

## Wave 3: hardening and storytelling ✅

- **Audit log.** `audit_events` for every state change, viewable by admins.
- **Sign-in rate limiting** on the server runtime.
- **Accessibility** pass (axe in E2E) and a performance budget for the demo's first load.
- **README** screenshots and GIF, OpenAPI reference page and an architecture walkthrough.

### WP-10 · Audit log and sign-in rate limiting ✅

_Owner area: the `audit` module, the rate limiter port, `features/audit/`._

- **Audit trail.** `audit_events` (append-only) records every AppEvent: the actor, the action, the subject, a short summary and non-secret metadata. Sign-in and sign-out are recorded too. `auditEntryFor` maps each event with an exhaustive `switch`, so a new event cannot be forgotten. Recording uses a bus subscriber after commit ([ADR 0010](adr/0010-audit-recording.md)).
- **Permission.** `audit:read` for owners and admins. `GET /api/audit-events` is cursor-paged by `(occurred_at, id)` and filters by action and actor.
- **Web.** `/settings/audit` with a filterable timeline, actor names, relative times, links to tickets, articles and members, and "Load more". Listed in the admin navigation.
- **Sign-in rate limiting.** Server runtime only. 5 attempts per 15 minutes per email and IP, and 20 per 15 minutes per IP, on sign-in and sign-up. A 429 carries `Retry-After`, and the sign-in page shows the wait. A successful sign-in clears its email key. `TRUST_PROXY` controls whether `X-Forwarded-For` is read ([ADR 0011](adr/0011-sign-in-rate-limiting.md)). The browser runtime passes a no-op limiter explicitly.
- **Tests.** Domain rules, use cases (including tenant isolation and the 403 for agents), PGlite contract, HTTP tests with a real limiter and a fixed clock, component and label tests, and `e2e/audit.spec.ts`.

### WP-11 · Accessibility, performance, API reference and README visuals ✅

_Owner area: `apps/web` polish, `scripts/`, `docs/`, README._

Shipped:

- **Accessibility.** `apps/web/e2e/a11y.spec.ts` scans every main page in light and dark themes with axe
  (WCAG 2.1 A and AA, plus best-practice landmarks). Serious and critical findings fail the run. Fixed:
  text tokens below 4.5:1 (info, success, warning, danger, fg-subtle), an accessible name that hid visible
  text on the account menu, the missing main landmark on sign-up, an opacity-reduced SLA timer, and the
  inbox `Enter` shortcut taking over focused links. Keyboard tests cover the skip link and the mobile
  navigation dialog's focus return.
- **Performance budget.** Heavy pages are lazy routes. `npm run check:budget` fails above 135 KiB gzip of
  initial JS (measured 123 KiB). CI runs it after the web build. Numbers are in
  [ARCHITECTURE.md](ARCHITECTURE.md#performance-budget).
- **API reference** at `/api-docs`, rendered from the live OpenAPI document. Scalar was measured and
  replaced by a small view ([ADR 0012](adr/0012-api-reference-without-scalar.md)).
- **README** rewritten as a portfolio page with the in-browser architecture, the AI key note and the
  screenshots.
- **Screenshots and GIF.** `npm run screenshots` writes `docs/screenshots/` from the production build.
  The GIF needs ffmpeg and is skipped without it.
