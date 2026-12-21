import { useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { apiMode } from '../../runtime/backend'
import { Badge, Button, TextField } from '../../shared/ui'
import { DEMO_PASSWORD, DEMO_PERSONAS, type DemoPersona } from './demo-personas'
import { useSignIn } from './session'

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
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        <header className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Sign in to Beacon Desk</h1>
          {apiMode === 'browser' ? (
            <p className="text-sm text-fg-muted">
              This demo runs its entire backend in your browser: API, business logic and a real
              PostgreSQL database.
            </p>
          ) : null}
        </header>

        <section aria-labelledby="personas" className="space-y-3">
          <h2 id="personas" className="text-xs font-medium uppercase tracking-wide text-fg-subtle">
            Continue as a demo user
          </h2>
          <ul className="space-y-2">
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

        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-xl border border-border bg-surface p-6 shadow-sm"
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
            <p role="alert" className="text-sm text-danger">
              {signIn.error.message}
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={signIn.isPending}>
            {signIn.isPending ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </div>
    </main>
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
      className="flex w-full items-start gap-3 rounded-xl border border-border bg-surface p-4 text-left transition hover:border-accent/50 hover:bg-surface-hover disabled:opacity-60"
    >
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/10 text-sm font-semibold text-accent"
      >
        {persona.name.slice(0, 1)}
      </span>
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="flex items-center gap-2 text-sm font-medium">
          {persona.name} <Badge>{persona.role}</Badge>
        </span>
        <span className="block text-xs text-fg-muted">{persona.blurb}</span>
      </span>
    </button>
  )
}
