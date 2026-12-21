import { type QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  redirect,
} from '@tanstack/react-router'
import { parseRangeDays, type RangeDays } from '../features/analytics/analytics-range'
import { SignInPage } from '../features/auth/SignInPage'
import { SignUpPage } from '../features/auth/SignUpPage'
import { parseInboxSearch } from '../features/tickets/inbox-search'
import { NewRequestPage } from '../features/tickets/NewRequestPage'
import { TicketDetailPage } from '../features/tickets/TicketDetailPage'
import { TicketsPage } from '../features/tickets/TicketsPage'
import { BASE_PATH } from '../runtime/backend'
import { sessionStore } from '../shared/auth/session-store'
import { AppLayout } from './AppLayout'
import { NotFoundPage } from './NotFoundPage'
import { RootErrorPage } from './RootErrorPage'

/**
 * Heavy, non-initial pages are lazy routes (their chunks load on first visit), so the
 * sign-in page and the inbox stay inside the initial budget (see docs/ARCHITECTURE.md).
 */
const AboutPage = lazyRouteComponent(() => import('../features/about/AboutPage'), 'AboutPage')
const ApiDocsPage = lazyRouteComponent(
  () => import('../features/api-docs/ApiDocsPage'),
  'ApiDocsPage',
)
const AiPage = lazyRouteComponent(() => import('../features/ai/AiPage'), 'AiPage')
const SlaSettingsPage = lazyRouteComponent(
  () => import('../features/sla/SlaSettingsPage'),
  'SlaSettingsPage',
)
const AnalyticsPage = lazyRouteComponent(
  () => import('../features/analytics/AnalyticsPage'),
  'AnalyticsPage',
)
const AuditPage = lazyRouteComponent(() => import('../features/audit/AuditPage'), 'AuditPage')
const MembersPage = lazyRouteComponent(
  () => import('../features/members/MembersPage'),
  'MembersPage',
)
const KnowledgeListPage = lazyRouteComponent(
  () => import('../features/knowledge/KnowledgePages'),
  'KnowledgeListPage',
)
const ArticlePage = lazyRouteComponent(
  () => import('../features/knowledge/KnowledgePages'),
  'ArticlePage',
)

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

const signUpRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-up',
  beforeLoad: () => {
    if (sessionStore.getToken()) throw redirect({ to: '/tickets' })
  },
  component: SignUpPage,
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

/** Public API reference: the live OpenAPI document, rendered by Scalar. */
const apiDocsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/api-docs',
  component: ApiDocsPage,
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
  // The inbox state lives in the URL: saved view, filters and search.
  validateSearch: (raw: Record<string, unknown>) => parseInboxSearch(raw),
  component: TicketsPage,
})

const slaSettingsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/sla',
  component: SlaSettingsPage,
})

const auditRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/audit',
  component: AuditPage,
})

const aiRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/ai',
  component: AiPage,
})

const analyticsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/analytics',
  // The window lives in the URL (`?range=7|30|90`) so a dashboard can be bookmarked.
  validateSearch: (raw: Record<string, unknown>): { range: RangeDays } => ({
    range: parseRangeDays(raw.range),
  }),
  component: AnalyticsPage,
})

const ticketDetailRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/tickets/$ticketId',
  component: TicketDetailPage,
})

const newRequestRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/requests/new',
  component: NewRequestPage,
})

const knowledgeRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/knowledge',
  validateSearch: (raw: Record<string, unknown>) => {
    const q =
      typeof raw.q === 'string' && raw.q.trim() !== '' ? raw.q.trim().slice(0, 200) : undefined
    return q ? { q } : {}
  },
  component: KnowledgeListPage,
})

const articleRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/knowledge/$articleId',
  component: ArticlePage,
})

const membersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/members',
  component: MembersPage,
})

const routeTree = rootRoute.addChildren([
  signInRoute,
  signUpRoute,
  appRoute.addChildren([
    aboutRoute,
    apiDocsRoute,
    authenticatedRoute.addChildren([
      indexRoute,
      ticketsRoute,
      slaSettingsRoute,
      auditRoute,
      aiRoute,
      analyticsRoute,
      ticketDetailRoute,
      newRequestRoute,
      knowledgeRoute,
      articleRoute,
      membersRoute,
    ]),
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
