import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Icon } from '@/app/icons'
import { useAsync } from '@/lib/useAsync'
import { ensureSeeded, listListeningTests, type TestWithStats } from '@/lib/db/repository'
import { formatBand } from '@/lib/scoring/bands'
import { formatRelative } from '@/lib/format'
import type { ListeningTest } from '@/lib/types'

type Filter = 'all' | 'todo' | 'done'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'todo', label: '未练习' },
  { key: 'done', label: '已练习' },
]

async function loadTests() {
  await ensureSeeded()
  return listListeningTests()
}

export function ListeningListPage() {
  const { data, loading, error } = useAsync(loadTests, [])
  const [filter, setFilter] = useState<Filter>('all')

  const tests = (data ?? []).filter((item) =>
    filter === 'all' ? true : filter === 'todo' ? item.attempts === 0 : item.attempts > 0,
  )

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      <header className="mb-6 flex items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">听力练习</h1>
          <p className="mt-2 text-sm text-muted">
            内置原创示例脚本，浏览器离线朗读；先听、再逐句精听，最后答题判分。
          </p>
        </div>
        <div className="flex gap-1 rounded-xl border border-line bg-panel p-1">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={[
                'rounded-lg px-3 py-1.5 text-xs transition-colors',
                filter === item.key ? 'bg-ink text-white' : 'text-muted hover:text-ink',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {loading && <p className="text-sm text-muted">正在载入题库…</p>}
      {error ? (
        <p className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
          题库读取失败：{String(error)}
        </p>
      ) : null}

      {!loading && !error && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {tests.map((item) => (
            <TestCard key={item.test.id} item={item} />
          ))}
        </div>
      )}

      {!loading && !error && tests.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-panel/60 px-8 py-12 text-center">
          <p className="text-sm text-muted">这个筛选下还没有套题。</p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-4 rounded-xl border border-line bg-panel px-4 py-2 text-sm text-ink hover:border-accent hover:text-accent"
          >
            看全部
          </button>
        </div>
      )}

      <p className="mt-8 text-xs leading-relaxed text-muted/80">
        说明：听力脚本为本项目原创，仅用于练习流程演示。想用真题音频，按「设置 → 题库」里的格式导入自己的题库包即可。
      </p>
    </div>
  )
}

function TestCard({ item }: { item: TestWithStats<ListeningTest> }) {
  const { test } = item

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-accent/50">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-medium leading-snug text-ink">{test.title}</h2>
          {item.bestBand ? (
            <span className="shrink-0 rounded-lg bg-accent-soft px-2 py-1 text-[11px] tabular-nums text-accent">
              Band {formatBand(item.bestBand)}
            </span>
          ) : (
            <span className="shrink-0 rounded-lg bg-paper px-2 py-1 text-[11px] text-muted">未练习</span>
          )}
        </div>
        {test.subtitle && <p className="mt-1.5 text-xs text-muted">{test.subtitle}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1">
            难度
            <span className="inline-flex gap-0.5" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => (
                <i
                  key={i}
                  className={[
                    'block size-1.5 rounded-full',
                    i < test.difficulty ? 'bg-accent' : 'bg-line',
                  ].join(' ')}
                />
              ))}
            </span>
          </span>
          <span>10 题</span>
          <span>{Math.round(test.durationSec / 60)} 分钟</span>
          {test.audio.src.startsWith('tts:') ? (
            <span className="inline-flex items-center gap-1 rounded bg-paper px-1.5 py-0.5">
              <Icon name="headphones" size={11} /> TTS 合成
            </span>
          ) : (
            <span className="rounded bg-paper px-1.5 py-0.5">音频</span>
          )}
          {test.tags.map((tag) => (
            <span key={tag} className="rounded bg-paper px-1.5 py-0.5">
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
        <p className="text-[11px] text-muted">
          {item.lastAttemptAt
            ? `上次练习 ${formatRelative(item.lastAttemptAt)} · 共 ${item.attempts} 次`
            : '可调语速、可逐句精听'}
        </p>
        <Link
          to="/listening/$testId"
          params={{ testId: test.id }}
          className="rounded-lg bg-ink px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent"
        >
          {item.attempts > 0 ? '再练一次' : '开始'}
        </Link>
      </div>
    </article>
  )
}
