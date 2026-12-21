import { Link, Outlet } from '@tanstack/react-router'
import { Brand } from './Brand'
import { ThemeSwitcher } from '../shared/theme'
import { buttonClasses } from '../shared/ui'

/** Layout for pages that work without a session, such as "How it works". */
export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:px-8">
          <Brand />
          <div className="ml-auto flex items-center gap-2">
            <ThemeSwitcher className="hidden sm:inline-flex" />
            <Link to="/sign-in" className={buttonClasses('secondary')}>
              Sign in
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-8">
        <Outlet />
      </main>
    </div>
  )
}
