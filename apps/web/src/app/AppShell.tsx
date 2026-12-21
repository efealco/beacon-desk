import { Link, Outlet, useNavigate } from '@tanstack/react-router'
import { useCurrentUser, useSignOut } from '../features/auth/session'
import { apiMode, resetDemoData } from '../runtime/backend'
import { Badge, Button } from '../shared/ui'

/** Authenticated layout: navigation, workspace identity and the page outlet. */
export function AppShell() {
  const me = useCurrentUser()
  const signOut = useSignOut()
  const navigate = useNavigate()

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border bg-surface/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link to="/tickets" className="flex items-center gap-2 text-sm font-semibold">
            <span
              aria-hidden
              className="size-2.5 rounded-full bg-accent shadow-[0_0_12px] shadow-accent"
            />
            Beacon Desk
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link
              to="/tickets"
              className="rounded-md px-2.5 py-1.5 text-fg-muted hover:text-fg [&.active]:bg-surface-hover [&.active]:text-fg"
            >
              Tickets
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            {me.data ? (
              <span className="hidden items-center gap-2 text-fg-muted sm:flex">
                {me.data.user.name} · {me.data.organization.name} <Badge>{me.data.role}</Badge>
              </span>
            ) : null}
            {apiMode === 'browser' ? (
              <Button
                variant="ghost"
                onClick={() => void resetDemoData()}
                title="Delete the in-browser database and start over"
              >
                Reset demo
              </Button>
            ) : null}
            <Button
              variant="secondary"
              onClick={() =>
                signOut.mutate(undefined, { onSettled: () => void navigate({ to: '/sign-in' }) })
              }
            >
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
