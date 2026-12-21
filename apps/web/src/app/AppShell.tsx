// Features register which query keys their realtime events invalidate.
import '../features/tickets/live'
import '../features/sla/live'
import '../features/ai/live'
import '../features/knowledge/live'
import '../features/members/live'
import '../features/analytics/live'
import { Link, Outlet } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { useCurrentUser } from '../features/auth/session'
import {
  Badge,
  BookOpenIcon,
  ClockIcon,
  Dialog,
  Button,
  MenuIcon,
  ShieldIcon,
  ChartIcon,
  SparklesIcon,
  TicketIcon,
  cn,
} from '../shared/ui'
import { Brand } from './Brand'
import { LiveIndicator } from '../shared/realtime/LiveIndicator'
import type { ConnectionStatus } from '../shared/realtime/event-stream'
import { useLiveUpdates } from '../shared/realtime/use-live-updates'
import { UserMenu } from './UserMenu'
import { SlaAlerts } from '../features/sla'

/** Two-person glyph for the members entry; kept local so the shared icon set stays untouched. */
function MembersGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      className="size-4"
      aria-hidden="true"
    >
      <circle cx="9" cy="8" r="3.5" />
      <path
        d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.7c1.8.9 2.9 2.8 3 5.3"
        strokeLinecap="round"
      />
    </svg>
  )
}

interface NavItem {
  readonly to: string
  readonly label: string
  readonly icon: ReactNode
}

const ABOUT: NavItem = {
  to: '/about',
  label: 'How it works',
  icon: <BookOpenIcon className="size-4" />,
}

/**
 * Primary navigation per role. Add an entry here when a feature gets a page (see the recipe
 * in CONVENTIONS.md). Requesters get their own requests and the help center; staff get the inbox
 * and the knowledge base; owners and admins also manage members.
 */
function navItemsFor(role: string | undefined): NavItem[] {
  if (role === undefined) return [ABOUT]
  if (role === 'requester') {
    return [
      { to: '/tickets', label: 'My requests', icon: <TicketIcon className="size-4" /> },
      { to: '/knowledge', label: 'Help center', icon: <BookOpenIcon className="size-4" /> },
      ABOUT,
    ]
  }
  const staff: NavItem[] = [
    { to: '/tickets', label: 'Inbox', icon: <TicketIcon className="size-4" /> },
    { to: '/knowledge', label: 'Knowledge base', icon: <BookOpenIcon className="size-4" /> },
    { to: '/ai', label: 'AI assistant', icon: <SparklesIcon className="size-4" /> },
  ]
  if (role === 'owner' || role === 'admin') {
    staff.push({ to: '/analytics', label: 'Analytics', icon: <ChartIcon className="size-4" /> })
    staff.push({ to: '/members', label: 'Members', icon: <MembersGlyph /> })
  }
  return [...staff, ABOUT]
}

/** Shown to owners and admins only. The settings page enforces the same rule. */
const ADMIN_NAV_ITEMS = [
  { to: '/settings/sla', label: 'SLA policies', icon: <ClockIcon className="size-4" /> },
  { to: '/settings/audit', label: 'Audit log', icon: <ShieldIcon className="size-4" /> },
] as const

/** Authenticated layout: a sidebar on desktop, a top bar and drawer on small screens. */
export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const liveStatus = useLiveUpdates()

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <SlaAlerts />
      <a
        href="#main"
        onClick={(event) => {
          // The router owns navigation, so move focus explicitly; the href stays as a fallback.
          event.preventDefault()
          document.getElementById('main')?.focus()
        }}
        className="sr-only z-50 rounded-md bg-surface px-3 py-2 text-sm font-medium shadow-overlay focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh border-r border-border bg-surface lg:flex">
        <SidebarContent liveStatus={liveStatus} />
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-surface/80 px-3 backdrop-blur-md lg:hidden">
          <Button
            variant="ghost"
            aria-label="Open navigation"
            onClick={() => setDrawerOpen(true)}
            className="size-9 p-0"
          >
            <MenuIcon className="size-5" />
          </Button>
          <Brand />
          <div className="ml-auto flex items-center gap-2">
            <LiveIndicator status={liveStatus} />
            <UserMenu />
          </div>
        </header>

        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 focus:outline-none sm:px-8"
        >
          <Outlet />
        </main>
      </div>

      <Dialog
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Navigation"
        placement="start"
      >
        <SidebarContent
          liveStatus={liveStatus}
          onNavigate={() => setDrawerOpen(false)}
          showBrand={false}
        />
      </Dialog>
    </div>
  )
}

function SidebarContent({
  liveStatus,
  onNavigate,
  showBrand = true,
}: {
  liveStatus: ConnectionStatus
  onNavigate?: () => void
  showBrand?: boolean
}) {
  const me = useCurrentUser()
  return (
    <div className="flex w-full flex-col gap-6 p-4">
      {showBrand ? (
        <div className="px-1 pt-1">
          <Brand />
        </div>
      ) : null}

      <nav aria-label="Primary" className="flex flex-col gap-1">
        {navItemsFor(me.data?.role).map((item) => (
          <NavLink key={item.to} to={item.to} onNavigate={onNavigate} icon={item.icon}>
            {item.label}
          </NavLink>
        ))}
        {me.data && ['owner', 'admin'].includes(me.data.role)
          ? ADMIN_NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} onNavigate={onNavigate} icon={item.icon}>
                {item.label}
              </NavLink>
            ))
          : null}
      </nav>

      <div className="mt-auto space-y-3 border-t border-border pt-4">
        {me.data ? (
          <div className="flex items-center justify-between gap-2 px-2.5 text-xs text-fg-muted">
            <span className="min-w-0 truncate font-medium text-fg">
              {me.data.organization.name}
            </span>
            <Badge>{me.data.role}</Badge>
          </div>
        ) : null}
        <div className="px-2.5">
          <LiveIndicator status={liveStatus} />
        </div>
        <UserMenu side="top" variant="row" />
      </div>
    </div>
  )
}

function NavLink({
  to,
  icon,
  children,
  onNavigate,
}: {
  to: string
  icon: ReactNode
  children: ReactNode
  onNavigate?: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      className={cn(
        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-fg-muted transition-colors',
        'hover:bg-surface-hover hover:text-fg [&.active]:bg-accent-subtle [&.active]:text-accent',
      )}
    >
      {icon}
      {children}
    </Link>
  )
}
