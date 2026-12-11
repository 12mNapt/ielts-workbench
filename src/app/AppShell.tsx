import { Link, useRouterState } from '@tanstack/react-router'
import { Icon } from './icons'
import { UpdateBanner } from './UpdateBanner'

const NAV = [
  { to: '/', label: '今日', icon: 'home' },
  { to: '/reading', label: '阅读', icon: 'book' },
  { to: '/listening', label: '听力', icon: 'headphones' },
  { to: '/vocab', label: '词汇', icon: 'spark' },
  { to: '/writing', label: '写作', icon: 'pen' },
  { to: '/speaking', label: '口语', icon: 'mic' },
  { to: '/errors', label: '错题', icon: 'flag' },
  { to: '/settings', label: '设置', icon: 'sliders' },
] as const

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-[76px] shrink-0 flex-col items-center gap-1 border-r border-line bg-panel py-5">
        <Link
          to="/"
          className="mb-4 grid size-10 place-items-center rounded-xl bg-accent text-[15px] font-semibold tracking-tight text-white"
          aria-label="回到今日"
        >
          雅
        </Link>

        {NAV.map((item) => {
          const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={[
                'flex w-[58px] flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] transition-colors',
                active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-paper hover:text-ink',
              ].join(' ')}
            >
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </Link>
          )
        })}

        <div className="mt-auto text-[10px] leading-tight text-muted/70">
          <span className="block text-center">本地</span>
          <span className="block text-center">离线</span>
        </div>
      </aside>

      <main className="min-w-0 flex-1">{children}</main>

      <UpdateBanner />
    </div>
  )
}
