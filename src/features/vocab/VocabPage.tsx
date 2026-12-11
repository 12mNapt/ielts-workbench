import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { getVocabStats, listVocab, resetDueTimes, type VocabRow, type VocabStats } from '@/lib/db/vocab'
import { MAX_BOX } from '@/lib/vocab/srs'
import { formatRelative } from '@/lib/format'

export function VocabPage() {
  const navigate = useNavigate()
  const [rows, setRows] = useState<VocabRow[] | null>(null)
  const [stats, setStats] = useState<VocabStats | null>(null)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [nextRows, nextStats] = await Promise.all([listVocab(), getVocabStats()])
    setRows(nextRows)
    setStats(nextStats)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return rows ?? []
    return (rows ?? []).filter(
      (row) =>
        row.word.term.toLowerCase().includes(keyword) ||
        row.word.meaning.includes(keyword) ||
        row.word.tags.some((tag) => tag.includes(keyword)),
    )
  }, [rows, query])

  async function reviewAll() {
    setBusy(true)
    try {
      await resetDueTimes()
      await navigate({ to: '/vocab/review' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">词汇</h1>
          <p className="mt-2 text-sm text-muted">
            雅思高频学术词，按间隔重复安排复习；本地存储，无需登录。
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Link
            to="/vocab/spelling"
            className="rounded-xl border border-accent/40 bg-accent-soft px-4 py-2.5 text-sm text-accent transition-colors hover:border-accent"
          >
            背诵模式
          </Link>
          <Link
            to="/settings"
            className="rounded-xl border border-line bg-panel px-4 py-2.5 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
          >
            管理词库
          </Link>
          <button
            type="button"
            onClick={() => void reviewAll()}
            disabled={busy || !stats?.reviews}
            className="rounded-xl border border-line bg-panel px-4 py-2.5 text-sm text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
            title={stats?.reviews ? '把全部已学词的到期时间重置为现在' : '还没有复习记录'}
          >
            复习全部
          </button>
          <Link
            to="/vocab/review"
            className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent"
          >
            {stats && stats.due + stats.newCount > 0 ? `开始复习 · ${Math.min(10, stats.due + stats.newCount)} 词` : '开始复习'}
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="词库总量" value={stats?.total ?? 0} suffix="词" />
        <StatCard label="自定义词" value={stats?.custom ?? 0} suffix="词" accent={(stats?.custom ?? 0) > 0} />
        <StatCard label="今日到期" value={stats?.due ?? 0} suffix="词" accent={(stats?.due ?? 0) > 0} />
        <StatCard label="待学习" value={stats?.newCount ?? 0} suffix="词" />
        <StatCard label="熟练掌握" value={stats?.mastered ?? 0} suffix="词" />
      </div>

      <div className="mt-6 flex items-center gap-3">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索单词、释义或话题…"
          className="w-full max-w-sm rounded-xl border border-line bg-panel px-4 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent"
        />
        <p className="text-xs text-muted">
          共 {filtered.length} 词 · 累计复习 {stats?.reviews ?? 0} 次
        </p>
      </div>

      <div className="mt-4 divide-y divide-line rounded-2xl border border-line bg-panel">
        {rows === null && <p className="px-5 py-6 text-sm text-muted">正在载入词库…</p>}
        {rows !== null && filtered.length === 0 && (
          <p className="px-5 py-10 text-center text-sm text-muted">没有匹配的词条。</p>
        )}
        {filtered.map((row) => (
          <VocabEntry key={row.word.id} row={row} />
        ))}
      </div>

      <p className="mt-8 text-xs leading-relaxed text-muted/80">
        间隔重复参考 SM-2：忘记 → 4 小时后重来；模糊 → 升一档；认识 → 升两档。达到第 {MAX_BOX} 档视为熟练。
        自己的生词表可以在「设置 → 词库」里导入 JSON 或 CSV，导入后会立即进入复习队列。
      </p>
    </div>
  )
}

function StatCard({
  label,
  value,
  suffix,
  accent = false,
}: {
  label: string
  value: number
  suffix: string
  accent?: boolean
}) {
  return (
    <div className="rounded-2xl border border-line bg-panel px-5 py-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1.5 flex items-baseline gap-1">
        <span className={['text-2xl font-semibold tabular-nums', accent ? 'text-accent' : 'text-ink'].join(' ')}>
          {value}
        </span>
        <span className="text-[11px] text-muted">{suffix}</span>
      </p>
    </div>
  )
}

function VocabEntry({ row }: { row: VocabRow }) {
  const { word, progress } = row
  const stateLabel = progress
    ? progress.box >= MAX_BOX - 1
      ? '熟练'
      : `第 ${progress.box + 1} 档 · ${formatRelative(progress.dueAt)}`
    : '新词'

  return (
    <details className="group px-5 py-4">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-base font-medium text-ink">{word.term}</span>
        <span className="text-xs text-muted">{word.phonetic}</span>
        <span className="rounded bg-paper px-1.5 py-0.5 text-[11px] text-muted">{word.pos}</span>
        <span className="text-sm text-ink/80">{word.meaning}</span>
        <span className="ml-auto flex items-center gap-2">
          {word.tags.map((tag) => (
            <span key={tag} className="rounded bg-paper px-1.5 py-0.5 text-[11px] text-muted">
              {tag}
            </span>
          ))}
          <span
            className={[
              'rounded px-1.5 py-0.5 text-[11px]',
              progress ? 'bg-accent-soft text-accent' : 'bg-paper text-muted',
            ].join(' ')}
          >
            {stateLabel}
          </span>
        </span>
      </summary>
      <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl bg-paper/60 px-4 py-3 text-sm lg:grid-cols-[1fr_auto]">
        <div>
          <p className="text-ink/90">{word.example}</p>
          <p className="mt-1 text-xs text-muted">{word.exampleCn}</p>
        </div>
        <p className="self-center text-xs text-muted">
          近义：{word.synonyms.join(' / ')}
          {progress ? ` · 复习 ${progress.reviews} 次` : ''}
        </p>
      </div>
    </details>
  )
}
