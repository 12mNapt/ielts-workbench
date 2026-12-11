import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Icon } from '@/app/icons'
import {
  ensureSeeded,
  listErrors,
  setErrorMastered,
  setErrorNote,
  setErrorReason,
  type ErrorWithContext,
} from '@/lib/db/repository'
import { ERROR_REASON_LABELS, QUESTION_TYPE_LABELS, type ErrorReason } from '@/lib/types'
import { formatRelative } from '@/lib/format'

type StatusFilter = 'todo' | 'all' | 'mastered'
type ReasonFilter = ErrorReason | 'none' | 'all'

const REASON_KEYS: (ErrorReason | 'none')[] = [
  ...(Object.keys(ERROR_REASON_LABELS) as ErrorReason[]),
  'none',
]

export function ErrorsPage() {
  const [items, setItems] = useState<ErrorWithContext[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [status, setStatus] = useState<StatusFilter>('todo')
  const [reason, setReason] = useState<ReasonFilter>('all')

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        await ensureSeeded()
        const rows = await listErrors()
        if (alive) setItems(rows)
      } catch (err) {
        if (alive) setLoadError(err)
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const pending = useMemo(() => items.filter((row) => !row.error.mastered), [items])

  const counts = useMemo(() => {
    const map = new Map<ErrorReason | 'none', number>()
    for (const row of pending) {
      const key: ErrorReason | 'none' = row.error.errorReason ?? 'none'
      map.set(key, (map.get(key) ?? 0) + 1)
    }
    return map
  }, [pending])

  const visible = items.filter((row) => {
    if (status === 'todo' && row.error.mastered) return false
    if (status === 'mastered' && !row.error.mastered) return false
    if (reason !== 'all' && (row.error.errorReason ?? 'none') !== reason) return false
    return true
  })

  function patch(questionId: string, fn: (row: ErrorWithContext) => ErrorWithContext) {
    setItems((prev) => prev.map((row) => (row.error.questionId === questionId ? fn(row) : row)))
  }

  async function changeReason(row: ErrorWithContext, next: ErrorReason | undefined) {
    patch(row.error.questionId, (r) => ({
      ...r,
      error: { ...r.error, errorReason: next },
    }))
    await setErrorReason(row.error.id, next)
  }

  async function toggleMastered(row: ErrorWithContext) {
    const next = !row.error.mastered
    patch(row.error.questionId, (r) => ({ ...r, error: { ...r.error, mastered: next } }))
    await setErrorMastered(row.error.id, next)
  }

  async function saveNote(row: ErrorWithContext, note: string) {
    patch(row.error.questionId, (r) => ({ ...r, error: { ...r.error, note } }))
    await setErrorNote(row.error.id, note)
  }

  return (
    <div className="mx-auto max-w-4xl px-10 py-10">
      <header className="mb-6 flex items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">错题本</h1>
          <p className="mt-2 text-sm text-muted">
            自动收录每一次答错的题。标错因、写一句话，比再刷十篇更有效。
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/reading"
            className="rounded-xl border border-line bg-panel px-3.5 py-2 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
          >
            做阅读
          </Link>
          <Link
            to="/listening"
            className="rounded-xl border border-line bg-panel px-3.5 py-2 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
          >
            做听力
          </Link>
        </div>
      </header>

      {loading && <p className="text-sm text-muted">正在读取错题…</p>}
      {loadError ? (
        <p className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
          读取失败：{String(loadError)}
        </p>
      ) : null}

      {!loading && !loadError && items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-panel/60 px-8 py-14 text-center">
          <p className="text-sm text-muted">错题本还是空的。</p>
          <p className="mt-1 text-xs text-muted/80">做完一篇阅读或一套听力并提交，答错的题会自动出现在这里。</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              to="/reading"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90"
            >
              <Icon name="book" size={16} /> 做阅读
            </Link>
            <Link
              to="/listening"
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 text-sm text-ink hover:border-accent hover:text-accent"
            >
              <Icon name="headphones" size={16} /> 做听力
            </Link>
          </div>
        </div>
      )}

      {!loading && items.length > 0 && (
        <>
          <section className="mb-6 rounded-2xl border border-line bg-panel p-5">
            <div className="flex items-baseline justify-between">
              <p className="text-xs text-muted">待攻克错因分布</p>
              <p className="text-xs tabular-nums text-muted">
                待攻克 <span className="text-ink">{pending.length}</span> / 共 {items.length}
              </p>
            </div>
            <div className="mt-3 space-y-2">
              {REASON_KEYS.map((key) => {
                const count = counts.get(key) ?? 0
                if (!count) return null
                const label = key === 'none' ? '未标注' : ERROR_REASON_LABELS[key]
                const width = pending.length ? Math.round((count / pending.length) * 100) : 0
                return (
                  <div key={key} className="flex items-center gap-3">
                    <span className="w-24 shrink-0 text-[11px] text-muted">{label}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
                      <div className="h-full rounded-full bg-accent/70" style={{ width: `${width}%` }} />
                    </div>
                    <span className="w-6 shrink-0 text-right text-[11px] tabular-nums text-muted">
                      {count}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'todo', label: '待攻克' },
                { key: 'all', label: '全部' },
                { key: 'mastered', label: '已攻克' },
              ] as { key: StatusFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatus(tab.key)}
                className={[
                  'rounded-lg border px-3 py-1.5 text-xs transition-colors',
                  status === tab.key
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-panel text-muted hover:text-ink',
                ].join(' ')}
              >
                {tab.label}
              </button>
            ))}
            <span className="mx-1 h-3 w-px bg-line" />
            <button
              type="button"
              onClick={() => setReason('all')}
              className={[
                'rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                reason === 'all' ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:text-ink',
              ].join(' ')}
            >
              全部错因
            </button>
            {(Object.keys(ERROR_REASON_LABELS) as ErrorReason[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setReason(reason === key ? 'all' : key)}
                className={[
                  'rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                  reason === key ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:text-ink',
                ].join(' ')}
              >
                {ERROR_REASON_LABELS[key]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setReason(reason === 'none' ? 'all' : 'none')}
              className={[
                'rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                reason === 'none' ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:text-ink',
              ].join(' ')}
            >
              未标注
            </button>
          </div>

          <div className="space-y-3">
            {visible.map((row) => (
              <article
                key={row.error.id}
                className={[
                  'rounded-2xl border bg-panel p-5',
                  row.error.mastered ? 'border-line opacity-70' : 'border-line',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-[11px] text-muted">
                    <span className="mr-1.5 rounded bg-paper px-1.5 py-0.5 text-[10px] text-muted">
                      {row.subject === 'listening' ? '听力' : '阅读'}
                    </span>
                    {row.testTitle} · 第 {row.question.order} 题 ·{' '}
                    {QUESTION_TYPE_LABELS[row.question.type]} · {formatRelative(row.error.createdAt)}
                  </p>
                  {row.error.mastered && (
                    <span className="shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">
                      已攻克
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm leading-relaxed text-ink">{row.question.prompt}</p>

                <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-lg bg-paper px-3 py-2">
                    <p className="text-[10px] text-muted">我的答案</p>
                    <p className="mt-0.5 break-all font-medium text-warn">
                      {row.error.value?.trim() ? row.error.value : '未作答'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-paper px-3 py-2">
                    <p className="text-[10px] text-muted">正确答案</p>
                    <p className="mt-0.5 break-all font-medium text-ink">{row.error.answer}</p>
                  </div>
                </div>

                {row.question.evidence && (
                  <p className="mt-2 border-l-2 border-line pl-3 text-[11px] leading-relaxed text-muted">
                    “{row.question.evidence.quote.trim()}”
                  </p>
                )}

                <input
                  value={row.error.note}
                  onChange={(event) => {
                    const next = event.target.value
                    patch(row.error.questionId, (r) => ({ ...r, error: { ...r.error, note: next } }))
                  }}
                  onBlur={(event) => void saveNote(row, event.target.value)}
                  placeholder="写一句自己的话：这题错在哪、下次怎么避开"
                  className="mt-3 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent focus:bg-panel"
                />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <select
                    value={row.error.errorReason ?? ''}
                    onChange={(event) => {
                      const value = event.target.value
                      void changeReason(row, value ? (value as ErrorReason) : undefined)
                    }}
                    className="rounded-lg border border-line bg-panel px-2 py-1.5 text-[11px] text-ink outline-none focus:border-accent"
                  >
                    <option value="">未标注错因</option>
                    {(Object.keys(ERROR_REASON_LABELS) as ErrorReason[]).map((key) => (
                      <option key={key} value={key}>
                        {ERROR_REASON_LABELS[key]}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => void toggleMastered(row)}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] transition-colors',
                      row.error.mastered
                        ? 'border-line text-muted hover:text-ink'
                        : 'border-accent/40 bg-accent-soft text-accent hover:bg-accent-soft/70',
                    ].join(' ')}
                  >
                    <Icon name="check" size={13} />
                    {row.error.mastered ? '重新标记待攻克' : '标记已攻克'}
                  </button>
                </div>
              </article>
            ))}
          </div>

          {visible.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line px-8 py-12 text-center">
              <p className="text-sm text-muted">这个筛选下没有错题。</p>
              <p className="mt-1 text-xs text-muted/80">
                换个筛选看看，或者去练习制造一点新错题。
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
