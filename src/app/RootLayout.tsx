import { Outlet, useRouterState } from '@tanstack/react-router'
import { AppShell } from './AppShell'

/** 练习页用 Focus 布局：隐藏导航，只留计时与提交，避免中途跳走 */
const FOCUS_ROUTE = /^\/reading\/[^/]+$/

export function RootLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  if (FOCUS_ROUTE.test(pathname)) {
    return (
      <div className="min-h-screen bg-paper">
        <Outlet />
      </div>
    )
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}
