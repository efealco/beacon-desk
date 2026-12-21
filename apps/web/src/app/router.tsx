import { type QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  redirect,
} from '@tanstack/react-router'
import { AboutPage } from '../features/about/AboutPage'
import { AiPage } from '../features/ai/AiPage'
import { SignInPage } from '../features/auth/SignInPage'
import { TicketsPage } from '../features/tickets/TicketsPage'
import { SlaSettingsPage } from '../features/sla/SlaSettingsPage'
import { BASE_PATH } from '../runtime/backend'
import { sessionStore } from '../shared/auth/session-store'
import { AppLayout } from './AppLayout'
import { NotFoundPage } from './NotFoundPage'
import { RootErrorPage } from './RootErrorPage'

/**
 * Route tree (code-based). Each feature contributes page components; routes are wired
 * here so the URL structure is visible in one file.
 */
export interface RouterContext {
  readonly queryClient: QueryClient
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  notFoundComponent: NotFoundPage,
  errorComponent: RootErrorPage,
})

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in',
  beforeLoad: () => {
    if (sessionStore.getToken()) throw redirect({ to: '/tickets' })
  },
  component: SignInPage,
})

/** Pathless layout: the app shell when signed in, the public frame when not. */
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'app',
  component: AppLayout,
})

/** Reachable with or without a session. */
const aboutRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/about',
  component: AboutPage,
})

/** Pathless layout route: everything below requires a session. */
const authenticatedRoute = createRoute({
  getParentRoute: () => appRoute,
  id: 'authenticated',
  beforeLoad: () => {
    if (!sessionStore.getToken()) throw redirect({ to: '/sign-in' })
  },
  component: Outlet,
})

const indexRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/tickets' })
  },
})

const ticketsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/tickets',
  component: TicketsPage,
})

const slaSettingsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/sla',
  component: SlaSettingsPage,
})

const aiRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/ai',
  component: AiPage,
})

const routeTree = rootRoute.addChildren([
  signInRoute,
  appRoute.addChildren([
    aboutRoute,
    authenticatedRoute.addChildren([indexRoute, ticketsRoute, slaSettingsRoute, aiRoute]),
  ]),
])

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
    basepath: BASE_PATH,
    defaultPreload: 'intent',
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
