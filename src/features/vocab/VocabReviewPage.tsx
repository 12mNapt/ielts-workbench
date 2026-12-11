import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { getDueWords, reviewVocab, type VocabRow } from '@/lib/db/vocab'
import { VOCAB_RATING_LABELS, type VocabRating } from '@/lib/types'

type Tally = Record<VocabRating, number>

const EMPTY_TALLY: Tally = { forgot: 0, fuzzy: 0, known: 0 }

export function VocabReviewPage() {
  const [queue, setQueue] = useState<VocabRow[] | null>(null)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [tally, setTally] = useState<Tally>(EMPTY_TALLY)
  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState(false)

  const loadQueue = useCallback(async () => {
    const rows = await getDueWords(10)
    setQueue(rows)
    setIndex(0)
    setFlipped(false)
    setTally(EMPTY_TALLY)
    setFinished(false)
  }, [])

  useEffect(() => {
    void loadQueue()
  }, [loadQueue])

  const current = queue?.[index]

  const rate = useCallback(
    async (rating: VocabRating) => {
      if (!current || busy) return
      setBusy(true)
      try {
        await reviewVocab(current.word.id, rating)
        setTally((prev) => ({ ...prev, [rating]: prev[rating] + 1 }))
        if (index + 1 >= (queue?.length ?? 0)) {
          setFinished(true)
        } else {
          setIndex(index + 1)
          setFlipped(false)
        }
      } finally {
        setBusy(false)
      }
    },
    [busy, current, index, queue],
  )

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (finished || !current) return
      if (!flipped) {
        if (event.key === ' ' || event.key === 'Enter' || event.key === 'ArrowUp') {
          event.preventDefault()
          setFlipped(true)
        }
        return
      }
      if (event.key === '1') void rate('forgot')
      if (event.key === '2') void rate('fuzzy')
      if (event.key === '3') void rate('known')
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, finished, flipped, rate])

  if (queue === null) {
    return (
      <div className="mx-auto max-w-2xl px-10 py-16">
        <p className="text-sm text-muted">正在准备复习队列…</p>
      </div>
    )
  }

  if (finished) {
    const total = tally.forgot + tally.fuzzy + tally.known
    return (
      <div className="mx-auto max-w-2xl px-10 py-16">
        <div className="rounded-3xl border border-line bg-panel px-8 py-10 text-center">
          <p className="text-xs tracking-[0.18em] text-muted">VOCAB SESSION</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">这一轮复习完成</h1>
          <p className="mt-2 text-sm text-muted">共复习 {total} 词。忘记的词已回到第一档，4 小时后会再次出现。</p>

          <div className="mt-8 grid grid-cols-3 gap-3">
            <TallyCard label={VOCAB_RATING_LABELS.forgot} value={tally.forgot} tone="warn" />
            <TallyCard label={VOCAB_RATING_LABELS.fuzzy} value={tally.fuzzy} tone="muted" />
            <TallyCard label={VOCAB_RATING_LABELS.known} value={tally.known} tone="accent" />
          </div>

          <div className="mt-8 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => void loadQueue()}
              className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent"
            >
              再来一轮
            </button>
            <Link
              to="/vocab"
              className="rounded-xl border border-line bg-panel px-4 py-2.5 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
            >
              返回词库
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!current) {
    return (
      <div className="mx-auto max-w-2xl px-10 py-16">
        <div className="rounded-3xl border border-dashed border-line bg-panel/60 px-8 py-12 text-center">
          <p className="text-sm text-muted">当前没有到期或新词。可以先到词库看看，或点「复习全部」重置到期时间。</p>
          <div className="mt-5 flex justify-center gap-2">
            <Link
              to="/vocab"
              className="rounded-xl border border-line bg-panel px-4 py-2 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
            >
              返回词库
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const progress = Math.round((index / queue.length) * 100)

  return (
    <div className="mx-auto max-w-2xl px-10 py-12">
      <div className="mb-6 flex items-center justify-between text-xs text-muted">
        <Link to="/vocab" className="hover:text-ink">
          ← 词库
        </Link>
        <span className="tabular-nums">
          {index + 1} / {queue.length}
        </span>
      </div>
      <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((value) => !value)}
        onKeyDown={() => setFlipped((value) => !value)}
        className="min-h-[320px] cursor-pointer rounded-3xl border border-line bg-panel px-8 py-10 transition-colors hover:border-accent/40"
      >
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-paper px-2.5 py-1 text-[11px] text-muted">
            {current.word.tags[0] ?? '词汇'}
          </span>
          <span className="text-[11px] text-muted/70">{flipped ? '再点一次可翻回' : '点击卡片或按空格显示释义'}</span>
        </div>

        <div className="mt-10 text-center">
          <p className="text-5xl font-semibold tracking-tight text-ink">{current.word.term}</p>
          <p className="mt-3 text-sm text-muted">
            {current.word.phonetic} · {current.word.pos}
          </p>
        </div>

        {flipped ? (
          <div className="mt-10 border-t border-line pt-6 text-center">
            <p className="text-lg text-ink">{current.word.meaning}</p>
            <p className="mt-4 text-sm leading-relaxed text-ink/80">{current.word.example}</p>
            <p className="mt-1 text-xs text-muted">{current.word.exampleCn}</p>
            <p className="mt-3 text-xs text-muted">近义：{current.word.synonyms.join(' / ')}</p>
          </div>
        ) : (
          <p className="mt-10 text-center text-sm text-muted/60">先回想意思，再看答案</p>
        )}
      </div>

      {flipped ? (
        <div className="mt-6 grid grid-cols-3 gap-3">
          <RatingButton label={VOCAB_RATING_LABELS.forgot} hint="1 · 4 小时后重来" tone="warn" disabled={busy} onClick={() => void rate('forgot')} />
          <RatingButton label={VOCAB_RATING_LABELS.fuzzy} hint="2 · 升一档" tone="muted" disabled={busy} onClick={() => void rate('fuzzy')} />
          <RatingButton label={VOCAB_RATING_LABELS.known} hint="3 · 升两档" tone="accent" disabled={busy} onClick={() => void rate('known')} />
        </div>
      ) : (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setFlipped(true)}
            className="rounded-xl bg-ink px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent"
          >
            显示释义
          </button>
        </div>
      )}
    </div>
  )
}

function RatingButton({
  label,
  hint,
  tone,
  disabled,
  onClick,
}: {
  label: string
  hint: string
  tone: 'warn' | 'muted' | 'accent'
  disabled: boolean
  onClick: () => void
}) {
  const toneClass =
    tone === 'warn'
      ? 'border-warn/30 bg-warn-soft text-warn hover:border-warn'
      : tone === 'accent'
        ? 'border-accent/30 bg-accent-soft text-accent hover:border-accent'
        : 'border-line bg-panel text-ink hover:border-accent'

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={['rounded-xl border px-3 py-3 text-left transition-colors disabled:opacity-50', toneClass].join(' ')}
    >
      <span className="block text-sm font-medium">{label}</span>
      <span className="mt-0.5 block text-[11px] opacity-70">{hint}</span>
    </button>
  )
}

function TallyCard({ label, value, tone }: { label: string; value: number; tone: 'warn' | 'muted' | 'accent' }) {
  const text = tone === 'warn' ? 'text-warn' : tone === 'accent' ? 'text-accent' : 'text-ink'
  return (
    <div className="rounded-2xl border border-line bg-paper/60 px-4 py-4">
      <p className={['text-2xl font-semibold tabular-nums', text].join(' ')}>{value}</p>
      <p className="mt-1 text-xs text-muted">{label}</p>
    </div>
  )
}
