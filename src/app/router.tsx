import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { RootLayout } from './RootLayout'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { ReadingListPage } from '@/features/reading/ReadingListPage'
import { ReadingPracticePage } from '@/features/reading/ReadingPracticePage'
import { ReadingReviewPage } from '@/features/reading/ReadingReviewPage'
import { ErrorsPage } from '@/features/errors/ErrorsPage'
import { SettingsPage } from '@/features/settings/SettingsPage'

const rootRoute = createRootRoute({ component: RootLayout })

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: DashboardPage,
})

const readingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reading',
  component: ReadingListPage,
})

const readingPracticeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reading/$testId',
  component: ReadingPracticePage,
})

const readingReviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reading/$testId/review/$attemptId',
  component: ReadingReviewPage,
})

const errorsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/errors',
  component: ErrorsPage,
})

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: SettingsPage,
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  readingRoute,
  readingPracticeRoute,
  readingReviewRoute,
  errorsRoute,
  settingsRoute,
])

export const router = createRouter({ routeTree, defaultPreload: 'intent' })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
