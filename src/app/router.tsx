import { createHashHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { RootLayout } from './RootLayout'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { ReadingListPage } from '@/features/reading/ReadingListPage'
import { ReadingPracticePage } from '@/features/reading/ReadingPracticePage'
import { ReadingReviewPage } from '@/features/reading/ReadingReviewPage'
import { ListeningListPage } from '@/features/listening/ListeningListPage'
import { ListeningPracticePage } from '@/features/listening/ListeningPracticePage'
import { ListeningReviewPage } from '@/features/listening/ListeningReviewPage'
import { VocabPage } from '@/features/vocab/VocabPage'
import { VocabReviewPage } from '@/features/vocab/VocabReviewPage'
import { VocabSpellingPage } from '@/features/vocab/VocabSpellingPage'
import { WritingListPage } from '@/features/writing/WritingListPage'
import { WritingEditorPage } from '@/features/writing/WritingEditorPage'
import { WritingReviewPage } from '@/features/writing/WritingReviewPage'
import { SpeakingListPage } from '@/features/speaking/SpeakingListPage'
import { SpeakingPracticePage } from '@/features/speaking/SpeakingPracticePage'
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

const listeningRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/listening',
  component: ListeningListPage,
})

const listeningPracticeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/listening/$testId',
  component: ListeningPracticePage,
})

const listeningReviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/listening/$testId/review/$attemptId',
  component: ListeningReviewPage,
})

const vocabRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/vocab',
  component: VocabPage,
})

const vocabReviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/vocab/review',
  component: VocabReviewPage,
})

const vocabSpellingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/vocab/spelling',
  component: VocabSpellingPage,
})

const writingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/writing',
  component: WritingListPage,
})

const writingEditorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/writing/$promptId',
  component: WritingEditorPage,
})

const writingReviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/writing/$essayId/review',
  component: WritingReviewPage,
})

const speakingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/speaking',
  component: SpeakingListPage,
})

const speakingPracticeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/speaking/$topicId',
  component: SpeakingPracticePage,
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
  listeningRoute,
  listeningPracticeRoute,
  listeningReviewRoute,
  vocabRoute,
  vocabReviewRoute,
  vocabSpellingRoute,
  writingRoute,
  writingEditorRoute,
  writingReviewRoute,
  speakingRoute,
  speakingPracticeRoute,
  errorsRoute,
  settingsRoute,
])

// Tauri 桌面端使用自定义协议，无法做 SPA 回退，改用 hash 路由保证刷新/直达可用
const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  history: isTauri ? createHashHistory() : undefined,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
