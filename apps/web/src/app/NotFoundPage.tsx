import { Link } from '@tanstack/react-router'
import { buttonClasses } from '../shared/ui'
import { Brand } from './Brand'

/** Shown for any URL that matches no route. */
export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-surface/80">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-4 sm:px-8">
          <Brand />
        </div>
      </header>
      <main className="grid flex-1 place-items-center px-4 py-16">
        <div className="max-w-md space-y-4 text-center animate-rise-in">
          <p className="font-mono text-sm font-medium text-accent">404</p>
          <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
          <p className="text-sm text-fg-muted">
            The page you are looking for does not exist or has moved.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link to="/" className={buttonClasses()}>
              Go to Beacon Desk
            </Link>
            <Link to="/about" className={buttonClasses('secondary')}>
              How it works
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
