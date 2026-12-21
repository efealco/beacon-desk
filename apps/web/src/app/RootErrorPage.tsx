import { Button } from '../shared/ui'
import { Brand } from './Brand'

/**
 * Last-resort screen for an unhandled render error. Shows the message, not the stack, and
 * offers a retry that re-renders the failed route.
 */
export function RootErrorPage({ error, reset }: { error: unknown; reset: () => void }) {
  const message = error instanceof Error ? error.message : 'Something unexpected happened.'
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-surface/80">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-4 sm:px-8">
          <Brand />
        </div>
      </header>
      <main className="grid flex-1 place-items-center px-4 py-16" role="alert">
        <div className="max-w-md space-y-4 text-center animate-rise-in">
          <h1 className="text-2xl font-semibold tracking-tight">This page failed to load</h1>
          <p className="text-sm text-fg-muted">{message}</p>
          <div className="flex justify-center pt-2">
            <Button onClick={reset}>Try again</Button>
          </div>
        </div>
      </main>
    </div>
  )
}
