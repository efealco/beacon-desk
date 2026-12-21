import type { ReactNode } from 'react'
import { cn } from '../../shared/ui'

/** One box in the diagram. `tone` marks the parts that only exist in one runtime. */
function Node({
  title,
  detail,
  tone = 'shared',
}: {
  title: string
  detail: string
  tone?: 'shared' | 'browser' | 'server'
}) {
  return (
    <div
      className={cn(
        'rounded-xl border bg-surface px-3.5 py-3 shadow-sm',
        tone === 'shared' && 'border-border-strong/70',
        tone === 'browser' && 'border-accent/40 bg-accent-subtle',
        tone === 'server' && 'border-success/40 bg-success/10',
      )}
    >
      <p className="text-sm font-semibold">{title}</p>
      <p className="text-xs text-fg-muted">{detail}</p>
    </div>
  )
}

/** A flow arrow: horizontal on desktop, pointing down on small screens. */
function Arrow() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className="mx-auto size-5 self-center rotate-90 text-fg-subtle md:rotate-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function Column({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="text-center text-[0.65rem] font-semibold tracking-wider text-fg-subtle uppercase">
        {label}
      </p>
      <div className="flex flex-1 flex-col justify-center gap-3">{children}</div>
    </div>
  )
}

/**
 * The request path in both runtimes. Shared layers (Hono API, use cases) are drawn once:
 * only the host and the database differ, which is the point of ADR 0001.
 */
export function ArchitectureDiagram() {
  return (
    <div
      role="img"
      aria-label="Diagram: the React page calls the Hono API through either a Service Worker with PGlite (this demo) or a Node server with PostgreSQL (production). Both run the same use cases."
      className="rounded-xl border border-border bg-canvas p-4 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="grid gap-3 md:grid-cols-[1fr_auto_1.1fr_auto_1fr_auto_1.1fr_auto_1.2fr]"
      >
        <Column label="Browser">
          <Node title="React page" detail="TanStack Router and Query" tone="shared" />
        </Column>
        <Arrow />
        <Column label="Host">
          <Node title="Service Worker" detail="Demo: intercepts /api" tone="browser" />
          <Node title="Node server" detail="Production: @hono/node-server" tone="server" />
        </Column>
        <Arrow />
        <Column label="Same code">
          <Node title="Hono API" detail="Routes, validation, auth" />
        </Column>
        <Arrow />
        <Column label="Same code">
          <Node title="Use cases" detail="Domain rules, authorization" />
        </Column>
        <Arrow />
        <Column label="Database">
          <Node title="PGlite" detail="PostgreSQL in WASM, on IndexedDB" tone="browser" />
          <Node title="PostgreSQL 17" detail="Via pg, with Drizzle" tone="server" />
        </Column>
      </div>
    </div>
  )
}
