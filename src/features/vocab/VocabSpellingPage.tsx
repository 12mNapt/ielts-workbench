import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { getDueWords, reviewVocab, type VocabRow } from '@/lib/db/vocab'
import type { VocabRating } from '@/lib/types'
import { formatPercent } from '@/lib/format'
import { maskTermInExample } from '@/lib/vocab/inflections'

const BATCH = 10

type Phase = 'typing' | 'correct' | 'wrong' | 'revealed' | 'done'

interface Tally {
  known: number
  fuzzy: number
  forgot: number
  firstTry: number
}

function normalizeInput(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

function hintFor(term: string): string {
  const first = term[0] ?? ''
  return `${first}${'·'.repeat(Math.max(term.length - 1, 0))}（${term.length} 个字母）`
}

function speakTerm(term: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(term)
  utterance.lang = 'en-GB'
  utterance.rate = 0.9
  window.speechSynthesis.speak(utterance)
}

export function VocabSpellingPage() {
  const [queue, setQueue] = useState<VocabRow[] | null>(null)
  const [index, setIndex] = useState(0)
  const [input, setInput] = useState('')
  const [phase, setPhase] = useState<Phase>('typing')
  const [attempts, setAttempts] = useState(0)
  const [tally, setTally] = useState<Tally>({ known: 0, fuzzy: 0, forgot: 0, firstTry: 0 })
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const rows = await getDueWords(BATCH)
    setQueue(rows)
    setIndex(0)
    setInput('')
    setPhase('typing')
    setAttempts(0)
    setTally({ known: 0, fuzzy: 0, forgot: 0, firstTry: 0 })
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const current = queue?.[index]
  const total = queue?.length ?? 0
  const masked = useMemo(
    () => (current?.word.example ? maskTermInExample(current.word.example, current.word.term) : ''),
    [current],
  )

  function check() {
    if (!current || phase !== 'typing' && phase !== 'wrong') return
    setAttempts((value) => value + 1)
    if (normalizeInput(input) === current.word.term.toLowerCase()) {
      setPhase('correct')
      speakTerm(current.word.term)
    } else {
      setPhase('wrong')
    }
  }

  function reveal() {
    if (!current) return
    setPhase('revealed')
    speakTerm(current.word.term)
  }

  async function rate(rating: VocabRating) {
    if (!current || saving) return
    setSaving(true)
    try {
      await reviewVocab(current.word.id, rating)
      setTally((prev) => ({
        known: prev.known + (rating === 'known' ? 1 : 0),
        fuzzy: prev.fuzzy + (rating === 'fuzzy' ? 1 : 0),
        forgot: prev.forgot + (rating === 'forgot' ? 1 : 0),
        firstTry: prev.firstTry + (phase === 'correct' && attempts === 1 ? 1 : 0),
      }))
      advance()
    } finally {
      setSaving(false)
    }
  }

  function advance() {
    if (!queue) return
    if (index + 1 >= queue.length) {
      setPhase('done')
      return
    }
    setIndex((value) => value + 1)
    setInput('')
    setAttempts(0)
    setPhase('typing')
  }

  if (queue === null) {
    return (
      <div className="mx-auto max-w-2xl px-10 py-16 text-sm text-muted">正在载入背诵队列…</div>
    )
  }

  if (queue.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-10 py-16">
        <h1 className="text-2xl font-semibold">暂时没有可背诵的词</h1>
        <p className="mt-2 text-sm text-muted">词库为空，或所有词都还没进入复习队列。</p>
        <Link to="/vocab" className="mt-6 inline-block text-sm text-accent hover:underline">
          ← 返回词库
        </Link>
      </div>
    )
  }

  if (phase === 'done') {
    const reviewed = tally.known + tally.fuzzy + tally.forgot
    return (
      <div className="mx-auto max-w-2xl px-10 py-16">
        <div className="rounded-2xl border border-line bg-panel p-8">
          <p className="text-xs tracking-[0.18em] text-muted">SPELLING SESSION</p>
          <h1 className="mt-2 text-2xl font-semibold">这一轮背诵完成</h1>
          <p className="mt-2 text-sm text-muted">
            共复习 {reviewed} 词 · 一次拼对 {tally.firstTry} 词 · 正确率{' '}
            {formatPercent(reviewed === 0 ? 0 : tally.firstTry / reviewed)}
          </p>
          <div className="mt-6 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-accent-soft px-4 py-3">
              <p className="text-lg font-semibold text-accent">{tally.known}</p>
              <p className="text-xs text-muted">认识</p>
            </div>
            <div className="rounded-xl bg-paper px-4 py-3">
              <p className="text-lg font-semibold text-ink">{tally.fuzzy}</p>
              <p className="text-xs text-muted">模糊</p>
            </div>
            <div className="rounded-xl bg-warn-soft px-4 py-3">
              <p className="text-lg font-semibold text-warn">{tally.forgot}</p>
              <p className="text-xs text-muted">忘记</p>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent"
            >
              再来一轮 · {Math.min(BATCH, 10)} 词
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

  const word = current?.word
  if (!word) return null
  const showAnswer = phase === 'correct' || phase === 'revealed'
  const canRate = showAnswer

  return (
    <div className="mx-auto max-w-2xl px-10 py-10">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.18em] text-muted">SPELLING · 背诵模式</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">看释义，盲拼单词</h1>
        </div>
        <Link to="/vocab" className="text-sm text-muted transition-colors hover:text-accent">
          ← 退出
        </Link>
      </header>

      <div className="mb-4 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </div>
        <span className="text-xs tabular-nums text-muted">
          {index + 1} / {total}
        </span>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-7">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="rounded bg-paper px-1.5 py-0.5 text-[11px] text-muted">{word.pos}</span>
          <span className="text-sm text-ink/80">{word.meaning}</span>
        </div>

        {word.example && (
          <p className="mt-4 text-sm leading-relaxed text-muted">
            {phase === 'typing' || phase === 'wrong' ? masked : word.example}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <input
            autoFocus
            value={input}
            disabled={showAnswer}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                if (showAnswer) return
                if (phase === 'typing') check()
                else if (phase === 'wrong') check()
              }
            }}
            placeholder="拼出这个单词…"
            className={[
              'w-full max-w-xs rounded-xl border px-4 py-3 text-base outline-none transition-colors',
              phase === 'correct'
                ? 'border-accent bg-accent-soft text-accent'
                : phase === 'wrong'
                  ? 'border-warn bg-warn-soft text-warn'
                  : 'border-line bg-paper text-ink placeholder:text-muted/60 focus:border-accent',
            ].join(' ')}
          />
          {!showAnswer && (
            <button
              type="button"
              onClick={check}
              disabled={!input.trim()}
              className="rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
            >
              检查
            </button>
          )}
          {!showAnswer && (
            <button
              type="button"
              onClick={reveal}
              className="rounded-xl border border-line bg-panel px-4 py-2.5 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
            >
              显示答案
            </button>
          )}
        </div>

        {phase === 'correct' && (
          <p className="mt-4 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">
            ✓ 拼写正确 · {word.term}{' '}
            <span className="text-accent/70">{word.phonetic}</span>
          </p>
        )}

        {phase === 'wrong' && (
          <div className="mt-4 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
            <p>✗ 还差一点。提示：{hintFor(word.term)}</p>
            <p className="mt-1 text-warn/80">可以再试一次，或者显示答案。</p>
          </div>
        )}

        {showAnswer && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-paper/70 px-4 py-3">
            <p className="text-sm">
              <span className="text-xs text-muted">正确答案 </span>
              <span className="font-medium text-ink">{word.term}</span>
              <span className="ml-2 text-xs text-muted">{word.phonetic}</span>
            </p>
            <button
              type="button"
              onClick={() => speakTerm(word.term)}
              className="text-xs text-accent hover:underline"
            >
              听发音
            </button>
            {word.exampleCn && <p className="w-full text-xs text-muted">{word.exampleCn}</p>}
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {tally.known + tally.fuzzy + tally.forgot} 词已评 · 一次拼对 {tally.firstTry} 词
        </p>
        {canRate ? (
          <div className="flex flex-wrap gap-2">
            <RateButton label="认识" hint="升两档" tone="accent" disabled={saving} onClick={() => void rate('known')} />
            <RateButton label="模糊" hint="升一档" disabled={saving} onClick={() => void rate('fuzzy')} />
            <RateButton label="忘记" hint="4 小时后" tone="warn" disabled={saving} onClick={() => void rate('forgot')} />
          </div>
        ) : (
          <p className="text-xs text-muted">拼对或显示答案后，按记忆程度评定，进入间隔复习。</p>
        )}
      </div>
    </div>
  )
}

function RateButton({
  label,
  hint,
  tone,
  disabled,
  onClick,
}: {
  label: string
  hint: string
  tone?: 'accent' | 'warn'
  disabled: boolean
  onClick: () => void
}) {
  const styles =
    tone === 'accent'
      ? 'border-accent/40 bg-accent-soft text-accent hover:border-accent'
      : tone === 'warn'
        ? 'border-warn/40 bg-warn-soft text-warn hover:border-warn'
        : 'border-line bg-panel text-ink hover:border-accent hover:text-accent'
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={['rounded-xl border px-4 py-2.5 text-sm transition-colors disabled:opacity-40', styles].join(' ')}
    >
      {label}
      <span className="ml-1.5 text-[11px] opacity-60">{hint}</span>
    </button>
  )
}
