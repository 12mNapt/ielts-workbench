import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Icon } from '@/app/icons'
import { useAsync } from '@/lib/useAsync'
import { ensureSeeded, getQuestions, getReadingTest, submitPractice } from '@/lib/db/repository'
import { QUESTION_TYPE_LABELS, type Question, type ReadingTest } from '@/lib/types'
import { formatDuration } from '@/lib/format'
import { unansweredCount } from '@/lib/scoring/score'

interface PracticeData {
  test: ReadingTest
  questions: Question[]
}

async function loadPractice(testId: string): Promise<PracticeData> {
  await ensureSeeded()
  const [test, questions] = await Promise.all([getReadingTest(testId), getQuestions(testId)])
  if (!test) throw new Error('题目不存在')
  return { test, questions }
}

export function ReadingPracticePage() {
  const { testId } = useParams({ from: '/reading/$testId' })
  const navigate = useNavigate()
  const { data, loading, error } = useAsync(() => loadPractice(testId), [testId])

  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [remaining, setRemaining] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const startedAtRef = useRef(Date.now())
  const submittingRef = useRef(false)
  const spentRef = useRef<{ id: string | null; at: number }>({ id: null, at: Date.now() })
  const spentAccRef = useRef<Record<string, number>>({})

  const questions = data?.questions ?? []
  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim()).length

  // 倒计时以题库时长为准
  useEffect(() => {
    if (data) setRemaining(data.test.durationSec)
  }, [data])

  function flushSpent(): Record<string, number> {
    const now = Date.now()
    const { id, at } = spentRef.current
    if (id) spentAccRef.current[id] = (spentAccRef.current[id] ?? 0) + (now - at)
    spentRef.current = { id: null, at: now }
    return spentAccRef.current
  }

  function touchQuestion(questionId: string) {
    const now = Date.now()
    const { id, at } = spentRef.current
    if (id) spentAccRef.current[id] = (spentAccRef.current[id] ?? 0) + (now - at)
    spentRef.current = { id: questionId, at: now }
  }

  async function handleSubmit(auto = false) {
    if (!data || submittingRef.current) return
    const unanswered = unansweredCount(data.questions, answers)
    if (!auto && unanswered > 0 && !window.confirm(`还有 ${unanswered} 题没有作答，确定提交吗？`)) {
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    const timeSpent = flushSpent()

    try {
      const attempt = await submitPractice({
        test: data.test,
        questions: data.questions,
        values: answers,
        timeSpent,
        startedAt: startedAtRef.current,
      })
      navigate({
        to: '/reading/$testId/review/$attemptId',
        params: { testId: data.test.id, attemptId: attempt.id },
        replace: true,
      })
    } catch (err) {
      submittingRef.current = false
      setSubmitting(false)
      window.alert(`提交失败：${String(err)}`)
    }
  }

  useEffect(() => {
    if (remaining === null) return
    if (remaining <= 0) {
      void handleSubmit(true)
      return
    }
    const timer = window.setTimeout(() => setRemaining((r) => (r ?? 1) - 1), 1000)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining])

  const groups = useMemo(() => {
    const out: { type: Question['type']; items: { question: Question; index: number }[] }[] = []
    questions.forEach((question, index) => {
      const last = out[out.length - 1]
      if (last && last.type === question.type) last.items.push({ question, index })
      else out.push({ type: question.type, items: [{ question, index }] })
    })
    return out
  }, [questions])

  if (loading) {
    return <div className="grid h-screen place-items-center text-sm text-muted">正在载入题目…</div>
  }

  if (error || !data) {
    return (
      <div className="grid h-screen place-items-center">
        <div className="text-center">
          <p className="text-sm text-muted">{String(error ?? '题目不存在')}</p>
          <Link
            to="/reading"
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 text-sm text-ink hover:border-accent hover:text-accent"
          >
            <Icon name="arrow-left" size={16} /> 返回题库
          </Link>
        </div>
      </div>
    )
  }

  const dirty = Object.values(answers).some((v) => v.trim())
  const lowTime = remaining !== null && remaining <= 5 * 60

  return (
    <div className="flex h-screen flex-col bg-paper">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-panel px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/reading"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-paper hover:text-ink"
            aria-label="返回题库"
            onClick={(event) => {
              if (dirty && !window.confirm('退出后本次作答不会保存，确定离开吗？')) {
                event.preventDefault()
              }
            }}
          >
            <Icon name="arrow-left" size={18} />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{data.test.title}</p>
            <p className="text-[11px] text-muted">阅读 · 练习模式</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4">
          <span className="hidden text-xs tabular-nums text-muted sm:inline">
            已答 {answeredCount} / {questions.length}
          </span>
          <span
            className={[
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm tabular-nums',
              lowTime ? 'bg-warn-soft text-warn' : 'bg-paper text-ink',
            ].join(' ')}
          >
            <Icon name="clock" size={15} />
            {remaining === null ? '--:--' : formatDuration(remaining)}
          </span>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSubmit(false)}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:opacity-60"
          >
            {submitting ? '提交中…' : '提交'}
          </button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px]">
        <section className="min-h-0 overflow-y-auto scroll-thin border-r border-line bg-panel px-8 py-8 lg:px-12">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Reading Passage</p>
          <h1 className="mt-2 text-2xl font-semibold leading-snug tracking-tight text-ink">
            {data.test.title}
          </h1>
          {data.test.subtitle && <p className="mt-1 text-sm text-muted">{data.test.subtitle}</p>}

          <div className="mt-6 space-y-5">
            {data.test.passage.map((paragraph) => (
              <div key={paragraph.index} className="grid grid-cols-[28px_minmax(0,1fr)] gap-2">
                <span className="pt-1 text-right text-[11px] tabular-nums text-muted/70">
                  {paragraph.index + 1}
                </span>
                <p className="passage">{paragraph.text}</p>
              </div>
            ))}
          </div>
        </section>

        <aside className="min-h-0 overflow-y-auto scroll-thin px-5 py-5">
          <div className="space-y-5">
            {groups.map((group) => (
              <div key={`${group.type}-${group.items[0].index}`}>
                <p className="mb-2 text-[11px] font-medium tracking-wide text-muted">
                  第 {group.items[0].index + 1}–{group.items[group.items.length - 1].index + 1} 题 ·{' '}
                  {QUESTION_TYPE_LABELS[group.type]}
                </p>
                <div className="space-y-3">
                  {group.items.map(({ question, index }) => (
                    <QuestionCard
                      key={question.id}
                      question={question}
                      number={index + 1}
                      value={answers[question.id] ?? ''}
                      onChange={(value) => {
                        touchQuestion(question.id)
                        setAnswers((prev) => ({ ...prev, [question.id]: value }))
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-xl border border-dashed border-line px-4 py-3 text-[11px] leading-relaxed text-muted">
            时间到会自动提交。作答只保存在本机浏览器里，刷新页面本次作答会丢失。
          </div>
        </aside>
      </div>
    </div>
  )
}

const TFNG_OPTIONS = ['TRUE', 'FALSE', 'NOT GIVEN'] as const

function QuestionCard({
  question,
  number,
  value,
  onChange,
}: {
  question: Question
  number: number
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <div className="flex items-baseline gap-2">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[11px] tabular-nums text-white">
          {number}
        </span>
        <span className="text-[11px] text-muted">{QUESTION_TYPE_LABELS[question.type]}</span>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-ink">{question.prompt}</p>

      <div className="mt-3">
        {question.type === 'tfng' ? (
          <div className="flex flex-wrap gap-2">
            {TFNG_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onChange(value === option ? '' : option)}
                className={[
                  'rounded-lg border px-3 py-1.5 text-xs font-medium tracking-wide transition-colors',
                  value === option
                    ? 'border-accent bg-accent text-white'
                    : 'border-line bg-paper text-muted hover:border-accent/60 hover:text-ink',
                ].join(' ')}
              >
                {option}
              </button>
            ))}
          </div>
        ) : question.type === 'gapfill' ? (
          <input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="填写答案"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent focus:bg-panel"
          />
        ) : (
          <div className="space-y-1.5">
            {(question.options ?? []).map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => onChange(value === option.key ? '' : option.key)}
                className={[
                  'flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                  value === option.key
                    ? 'border-accent bg-accent-soft text-ink'
                    : 'border-line bg-paper text-muted hover:border-accent/60 hover:text-ink',
                ].join(' ')}
              >
                <span
                  className={[
                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border text-[10px]',
                    value === option.key
                      ? 'border-accent bg-accent text-white'
                      : 'border-line text-muted',
                  ].join(' ')}
                >
                  {option.key}
                </span>
                <span className="leading-relaxed">{option.text}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
