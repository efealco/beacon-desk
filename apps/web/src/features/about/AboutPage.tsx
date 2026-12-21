import { Link } from '@tanstack/react-router'
import { apiMode } from '../../runtime/backend'
import { Badge, Card, Tabs, buttonClasses } from '../../shared/ui'
import { ExternalLinkIcon } from '../../shared/ui/icons'
import { ArchitectureDiagram } from './ArchitectureDiagram'
import { HealthPanel } from './HealthPanel'

const REPO_URL = 'https://github.com/efealco/beacon-desk'
const ARCHITECTURE_URL = `${REPO_URL}/blob/main/docs/ARCHITECTURE.md`
const ADR_URL = `${REPO_URL}/blob/main/docs/adr/0001-one-backend-two-runtimes.md`

const STACK: readonly { group: string; items: readonly string[] }[] = [
  {
    group: 'Frontend',
    items: ['React 19', 'TanStack Router', 'TanStack Query', 'Tailwind CSS v4', 'Vite'],
  },
  {
    group: 'Backend',
    items: ['Hono (typed RPC)', 'zod + OpenAPI', 'Drizzle ORM', 'Web Crypto', 'Clean architecture'],
  },
  {
    group: 'Data and runtime',
    items: ['PostgreSQL 17', 'PGlite (WASM)', 'IndexedDB', 'Service Worker', 'Docker Compose'],
  },
  {
    group: 'Quality',
    items: [
      'TypeScript (strict)',
      'Vitest',
      'Testing Library',
      'Playwright',
      'ESLint and Prettier',
    ],
  },
]

/** The portfolio story: what runs where, and a live proof that the API answers. */
export function AboutPage() {
  return (
    <div className="space-y-14">
      <section className="space-y-6">
        <p className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-accent uppercase">
          <Badge tone="info">Portfolio demo</Badge>
          Full-stack, no server
        </p>
        <div className="max-w-3xl space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            A helpdesk backend that runs inside your browser
          </h1>
          <p className="text-base text-fg-muted">
            Beacon Desk is an AI-assisted, multi-tenant helpdesk. This page is hosted on GitHub
            Pages, which only serves static files. Every API request still goes through the real
            Hono routes, the real use cases and a real PostgreSQL database. All of it runs in a
            Service Worker in your tab.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/tickets" className={buttonClasses()}>
            Open the demo
          </Link>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses('secondary')}
          >
            View source on GitHub
            <ExternalLinkIcon className="size-3.5" />
          </a>
        </div>
      </section>

      <section aria-labelledby="architecture-heading" className="space-y-5">
        <div className="max-w-2xl space-y-2">
          <h2 id="architecture-heading" className="text-xl font-semibold tracking-tight">
            One backend, two runtimes
          </h2>
          <p className="text-sm text-fg-muted">
            The same code runs in both places. Only the host and the database change. Business logic
            has no
            <code className="mx-1 rounded bg-surface-hover px-1 py-0.5 font-mono text-xs">
              if (browser)
            </code>
            branch, so the demo exercises the same validation, authorization and SQL as production.
          </p>
        </div>
        <ArchitectureDiagram />
        <Tabs
          label="Runtime details"
          defaultValue={apiMode === 'browser' ? 'browser' : 'server'}
          items={[
            {
              id: 'browser',
              label: 'Browser (this demo)',
              content: (
                <div className="grid gap-4 text-sm text-fg-muted sm:grid-cols-2">
                  <p>
                    A Service Worker intercepts <code className="font-mono text-xs">/api</code>{' '}
                    requests and passes them to the Hono app. The database is PGlite, PostgreSQL
                    compiled to WebAssembly, persisted to IndexedDB. Cold start takes a couple of
                    seconds. Warm requests take milliseconds.
                  </p>
                  <p>
                    Because the worker is shared, every open tab sees the same data and realtime
                    events. The browser can stop an idle worker, so no state lives only in memory.
                  </p>
                </div>
              ),
            },
            {
              id: 'server',
              label: 'Server (production)',
              content: (
                <div className="grid gap-4 text-sm text-fg-muted sm:grid-cols-2">
                  <p>
                    A Node.js process hosts the same Hono app with{' '}
                    <code className="font-mono text-xs">@hono/node-server</code>. Repositories use a{' '}
                    <code className="font-mono text-xs">pg</code> connection pool against PostgreSQL
                    17.
                  </p>
                  <p>
                    Only the composition root differs. It picks the database driver, the event bus
                    and the AI adapter. Docker Compose starts the stack.
                  </p>
                </div>
              ),
            },
          ]}
        />
      </section>

      <section aria-labelledby="live-heading" className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-2">
          <h2 id="live-heading" className="text-xl font-semibold tracking-tight">
            Proof it is running
          </h2>
          <p className="text-sm text-fg-muted">
            The panel calls the API you are talking to right now. The latency is measured in your
            browser, so it includes the Service Worker hop. Runtime{' '}
            <Badge tone="info">browser</Badge> means the API answered inside the worker, not on a
            server.
          </p>
        </div>
        <HealthPanel />
      </section>

      <section aria-labelledby="stack-heading" className="space-y-5">
        <h2 id="stack-heading" className="text-xl font-semibold tracking-tight">
          Tech stack
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {STACK.map((group) => (
            <Card key={group.group} className="space-y-3 p-5">
              <h3 className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">
                {group.group}
              </h3>
              <ul className="flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <li key={item}>
                    <span className="inline-flex rounded-md border border-border bg-canvas px-2 py-1 text-xs font-medium">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="read-heading" className="space-y-4 border-t border-border pt-10">
        <h2 id="read-heading" className="text-xl font-semibold tracking-tight">
          Read the code
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          <ResourceLink
            href={REPO_URL}
            title="Repository"
            description="The full monorepo, with tests and CI."
          />
          <ResourceLink
            href={ARCHITECTURE_URL}
            title="Architecture"
            description="Layers, dependency rule and request flow."
          />
          <ResourceLink
            to="/api-docs"
            title="API reference"
            description="Every endpoint, parameter and response, rendered in the page."
          />
          <ResourceLink
            href={ADR_URL}
            title="ADR 0001"
            description="Why one backend codebase runs in two runtimes."
          />
        </ul>
      </section>
    </div>
  )
}

type ResourceLinkProps = { title: string; description: string } & (
  { href: string; to?: undefined } | { to: string; href?: undefined }
)

function ResourceLink({ href, to, title, description }: ResourceLinkProps) {
  const className =
    'group flex h-full flex-col gap-1.5 rounded-xl border border-border bg-surface p-4 shadow-sm transition-colors hover:border-accent/50'
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        {title}
        {to ? null : (
          <ExternalLinkIcon className="size-3.5 text-fg-subtle transition-transform group-hover:-translate-y-px group-hover:translate-x-px" />
        )}
      </span>
      <span className="text-xs text-fg-muted">{description}</span>
    </>
  )
  if (to) {
    return (
      <li>
        <Link to={to} className={className}>
          {body}
        </Link>
      </li>
    )
  }
  return (
    <li>
      <a href={href} target="_blank" rel="noreferrer" className={className}>
        {body}
      </a>
    </li>
  )
}
