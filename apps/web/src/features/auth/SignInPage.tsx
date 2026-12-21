import { Link, useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Brand } from '../../app/Brand'
import { apiMode } from '../../runtime/backend'
import { ThemeSwitcher } from '../../shared/theme'
import { Avatar, Badge, Button, Card, Spinner, TextField, buttonClasses, cn } from '../../shared/ui'
import { BookOpenIcon, ExternalLinkIcon } from '../../shared/ui/icons'
import { DEMO_PASSWORD, DEMO_PERSONAS, type DemoPersona } from './demo-personas'
import { useSignIn } from './session'
import { signInErrorMessage } from './sign-in-error'

export function SignInPage() {
  const signIn = useSignIn()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const submit = (credentials: { email: string; password: string }) =>
    signIn.mutate(credentials, { onSuccess: () => void navigate({ to: '/tickets' }) })

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit({ email, password })
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative flex flex-col justify-between gap-10 overflow-hidden border-b border-border bg-surface-raised px-6 py-8 sm:px-10 lg:border-r lg:border-b-0 lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 -left-32 size-[32rem] rounded-full bg-accent/15 blur-3xl"
        />
        <div className="relative flex items-center justify-between gap-4">
          <Brand />
        </div>

        <div className="relative max-w-md space-y-6">
          <p className="text-xs font-medium tracking-wide text-accent uppercase">
            AI-assisted helpdesk
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-balance">
            Support queues that triage themselves, one approved suggestion at a time.
          </h2>
          <p className="text-sm text-fg-muted">
            Multi-tenant workspaces, role-based access and a ticket lifecycle with SLA-ready data,
            on a clean hexagonal backend.
          </p>

          {apiMode === 'browser' ? (
            <Card className="flex gap-3 bg-surface/70 p-4 backdrop-blur-sm">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-success/15 text-success">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className="size-4"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div className="space-y-1">
                <p className="text-sm font-medium">Runs entirely in your browser</p>
                <p className="text-xs text-fg-muted">
                  The API, business logic and a real PostgreSQL database run in a Service Worker.
                  Nothing is sent to a server, and your data stays on this device.
                </p>
              </div>
            </Card>
          ) : null}

          <Link to="/about" className={cn(buttonClasses('secondary'), 'w-fit')}>
            <BookOpenIcon className="size-4" />
            How this demo works
          </Link>
        </div>

        <p className="relative text-xs text-fg-subtle">
          <a
            href="https://github.com/efealco/beacon-desk"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 hover:text-fg hover:underline"
          >
            Source on GitHub
            <ExternalLinkIcon className="size-3" />
          </a>
        </p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-10">
        <div className="w-full max-w-md space-y-7 animate-rise-in">
          <div className="flex items-center justify-between gap-4">
            <span className="lg:hidden">
              <Brand />
            </span>
            <ThemeSwitcher className="ml-auto" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">Sign in to Beacon Desk</h1>
            <p className="text-sm text-fg-muted">Pick a demo user, or sign in with the form.</p>
          </div>

          <section aria-labelledby="personas" className="space-y-3">
            <h2
              id="personas"
              className="text-xs font-medium tracking-wide text-fg-subtle uppercase"
            >
              Continue as a demo user
            </h2>
            <ul className="grid gap-2">
              {DEMO_PERSONAS.map((persona) => (
                <li key={persona.email}>
                  <PersonaButton
                    persona={persona}
                    disabled={signIn.isPending}
                    onClick={() => submit({ email: persona.email, password: DEMO_PASSWORD })}
                  />
                </li>
              ))}
            </ul>
          </section>

          <div className="flex items-center gap-3 text-xs text-fg-subtle" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            or with email
            <span className="h-px flex-1 bg-border" />
          </div>

          <form
            onSubmit={onSubmit}
            className="space-y-4 rounded-xl border border-border bg-surface p-6 shadow-card"
          >
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {signIn.error ? (
              <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
                {signInErrorMessage(signIn.error)}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={signIn.isPending}>
              {signIn.isPending ? (
                <>
                  <Spinner label="" className="size-3.5" />
                  Signing in…
                </>
              ) : (
                'Sign in'
              )}
            </Button>
          </form>
          <p className="text-center text-sm text-fg-muted">
            New here?{' '}
            <Link to="/sign-up" className="font-medium text-accent hover:underline">
              Create a workspace
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

function PersonaButton({
  persona,
  disabled,
  onClick,
}: {
  persona: DemoPersona
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group flex w-full items-center gap-3.5 rounded-xl border border-border bg-surface p-3.5 text-left shadow-sm transition-colors hover:border-accent/50 hover:bg-surface-hover focus-visible:outline-accent disabled:opacity-60"
    >
      <Avatar name={persona.name} size="lg" />
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="flex items-center gap-2 text-sm font-medium">
          {persona.name} <Badge>{persona.role}</Badge>
        </span>
        <span className="block text-xs text-fg-muted">{persona.blurb}</span>
      </span>
      <span
        aria-hidden="true"
        className="text-fg-subtle transition-transform group-hover:translate-x-0.5"
      >
        →
      </span>
    </button>
  )
}
