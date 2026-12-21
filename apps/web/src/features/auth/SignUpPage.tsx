import { Link, useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Brand } from '../../app/Brand'
import { api, unwrap } from '../../shared/api/client'
import { sessionStore } from '../../shared/auth/session-store'
import { Button, Card, TextField } from '../../shared/ui'
import { authKeys } from './session'
import { useQueryClient } from '@tanstack/react-query'
import { useMutation } from '@tanstack/react-query'

/** Creates an organization and its first owner, then signs them in. */
export function SignUpPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [organizationName, setOrganizationName] = useState('')

  const signUp = useMutation({
    mutationFn: (input: {
      name: string
      email: string
      password: string
      organizationName: string
    }) => unwrap(api.auth['sign-up'].$post({ json: input })),
    onSuccess: (session) => {
      queryClient.clear()
      sessionStore.setToken(session.token)
      queryClient.setQueryData(authKeys.me, {
        user: session.user,
        organization: session.organization,
        role: session.role,
      })
      void navigate({ to: '/tickets' })
    },
  })

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    signUp.mutate({ name, email, password, organizationName })
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-6 py-12">
      <Brand />
      <Card className="space-y-6 p-6">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Create a workspace</h1>
          <p className="text-sm text-fg-muted">
            You will be the owner. Invite your team from Members.
          </p>
        </div>
        <form onSubmit={onSubmit} aria-label="Sign up" className="space-y-5">
          <TextField
            label="Your name"
            autoComplete="name"
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            label="Work email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="new-password"
            required
            maxLength={1024}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint="At least 10 characters, and not the same as your email."
          />
          <TextField
            label="Organization name"
            required
            maxLength={200}
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
          />
          {signUp.error ? (
            <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
              {signUp.error.message}
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={signUp.isPending}>
            {signUp.isPending ? 'Creating…' : 'Create workspace'}
          </Button>
        </form>
      </Card>
      <p className="text-center text-sm text-fg-muted">
        Already have an account?{' '}
        <Link to="/sign-in" className="font-medium text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </main>
  )
}
