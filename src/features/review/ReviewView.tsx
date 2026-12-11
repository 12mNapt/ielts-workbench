import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Icon } from '@/app/icons'
import { useAsync } from '@/lib/useAsync'
import {
  ensureSeeded,
  getAttempt,
  getListeningTest,
  getQuestionsFor,
  getReadingTest,
  listErrors,
  setErrorReason,
} from '@/lib/db/repository'
import {
  ERROR_REASON_LABELS,
  QUESTION_TYPE_LABELS,
  type Attempt,
  type ErrorReason,
  type ListeningTest,
  type Question,
  type ReadingTest,
  type Subject,
} from '@/lib/types'
import { formatBand } from '@/lib/scoring/bands'
import { spellingHint } from '@/lib/scoring/score'
import { formatDateTime, formatPercent } from '@/lib/format'

interface ReviewData {
  attempt: Attempt
  test: ReadingTest | ListeningTest
  questions: Question[]
  /** questionId → errorItemId，用于把错因写回错题本 */
  errorIds: Record<string, string>
  reasons: Record<string, ErrorReason | undefined>
}

async function loadReview(
  subject: Subject,
  testId: string,
  attemptId: string,
): Promise<ReviewData> {
  await ensureSeeded()
  const attempt = await getAttempt(attemptId)
  if (!attempt) throw new Error('找不到这次练习记录')

  const [test, questions, errors] = await Promise.all([
    subject === 'listening' ? getListeningTest(testId) : getReadingTest(testId),
    getQuestionsFor(subject, testId),
    listErrors(),
  ])
  if (!test) throw new Error('找不到对应题目')

  const errorIds: Record<string, string> = {}
  const reasons: Record<string, ErrorReason | undefined> = {}
  for (const row of errors) {
    errorIds[row.error.questionId] = row.error.id
    reasons[row.error.questionId] = row.error.errorReason
  }

  return { attempt, test, questions, errorIds, reasons }
}

function speakLine(text: string, rate = 0.95) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-GB'
  utterance.rate = rate
  window.speechSynthesis.speak(utterance)
}

export function ReviewView({
  subject,
  testId,
  attemptId,
}: {
  subject: Subject
  testId: string
  attemptId: string
}) {
  const { data, loading, error } = useAsync(
    () => loadReview(subject, testId, attemptId),
    [subject, testId, attemptId],
  )
  const [reasons, setReasons] = useState<Record<string, ErrorReason | undefined>>({})
  const [onlyWrong, setOnlyWrong] = useState(false)

  if (loading) {
    return <div className="grid min-h-screen place-items-center text-sm text-muted">正在复盘…</div>
  }

  if (error || !data) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="text-center">
          <p className="text-sm text-muted">{String(error ?? '找不到这次练习记录')}</p>
          <Link
            to={subject === 'listening' ? '/listening' : '/reading'}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 text-sm text-ink hover:border-accent hover:text-accent"
          >
            <Icon name="arrow-left" size={16} /> 返回题库
          </Link>
        </div>
      </div>
    )
  }

  const { attempt, test, questions, errorIds } = data
  const reasonMap = { ...data.reasons, ...reasons }
  const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a]))
  const wrongCount = attempt.total - attempt.rawScore
  const isListening = test.subject === 'listening'
  const spellingNote = isListening
    ? '拼写很接近正确答案（{hint}），IELTS 听力填空拼错或单复数不一致同样算错。'
    : '拼写很接近正确答案（{hint}），IELTS 阅读填空拼错即算错，注意留出检查时间。'

  async function saveReason(questionId: string, reason: ErrorReason | undefined) {
    setReasons((prev) => ({ ...prev, [questionId]: reason }))
    const errorId = errorIds[questionId]
    if (errorId) await setErrorReason(errorId, reason)
  }

  const visible = questions.filter((q) => {
    if (!onlyWrong) return true
    return !answerMap.get(q.id)?.correct
  })

  function evidenceLine(question: Question): { label: string; text: string; quote: string } | null {
    const evidence = question.evidence
    if (!evidence) return null
    if (test.subject === 'listening') {
      const line = test.audio.transcript[evidence.paragraphIndex]
      if (!line) return null
      return {
        label: `音频原文 · 第 ${evidence.paragraphIndex + 1} 句`,
        text: line.speaker ? `${line.speaker}: ${line.text}` : line.text,
        quote: evidence.quote,
      }
    }
    const paragraph = test.passage[evidence.paragraphIndex]
    if (!paragraph) return null
    return {
      label: `原文依据 · 第 ${evidence.paragraphIndex + 1} 段`,
      text: paragraph.text,
      quote: evidence.quote,
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-10 py-10">
      <div className="mb-6 flex items-center justify-between">
        <Link
          to={subject === 'listening' ? '/listening' : '/reading'}
          className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink"
        >
          <Icon name="arrow-left" size={15} /> 返回题库
        </Link>
        <Link to="/errors" className="text-xs text-muted transition-colors hover:text-accent">
          看错题本 →
        </Link>
      </div>

      <header className="rounded-2xl border border-line bg-panel p-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted">
              Practice Review · {isListening ? 'Listening' : 'Reading'}
            </p>
            <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-ink">{test.title}</h1>
            <p className="mt-1.5 text-xs text-muted">
              {formatDateTime(attempt.submittedAt)} 提交 · 用时{' '}
              {Math.max(1, Math.round(attempt.durationSec / 60))} 分钟
            </p>
          </div>
          <div className="flex items-end gap-6">
            <div className="text-right">
              <p className="text-[11px] text-muted">Band</p>
              <p className="text-4xl font-semibold tabular-nums leading-none tracking-tight text-ink">
                {formatBand(attempt.band)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted">正确</p>
              <p className="text-4xl font-semibold tabular-nums leading-none tracking-tight text-accent">
                {attempt.rawScore}
                <span className="text-lg text-muted"> / {attempt.total}</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted">正确率</p>
              <p className="text-4xl font-semibold tabular-nums leading-none tracking-tight text-ink">
                {formatPercent(attempt.rawScore / attempt.total)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-xs text-muted">
            {wrongCount > 0
              ? `${wrongCount} 道错题已自动进入错题本，可以现在标注错因。`
              : '全对，没有新增错题。'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyWrong((v) => !v)}
              className={[
                'rounded-lg border px-3 py-1.5 text-xs transition-colors',
                onlyWrong ? 'border-ink bg-ink text-white' : 'border-line text-muted hover:text-ink',
              ].join(' ')}
            >
              只看错题
            </button>
            <Link
              to={isListening ? '/listening/$testId' : '/reading/$testId'}
              params={{ testId: test.id }}
              className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent/90"
            >
              再做一次
            </Link>
          </div>
        </div>
      </header>

      <div className="mt-6 space-y-4">
        {visible.map((question) => {
          const answer = answerMap.get(question.id)
          const correct = Boolean(answer?.correct)
          const number = questions.findIndex((q) => q.id === question.id) + 1
          const hint = correct ? null : spellingHint(question, answer?.value ?? '')
          const evidence = evidenceLine(question)

          return (
            <article
              key={question.id}
              className={[
                'rounded-2xl border bg-panel p-5',
                correct ? 'border-line' : 'border-warn/25',
              ].join(' ')}
            >
              <div className="flex items-start gap-3">
                <span
                  className={[
                    'grid size-6 shrink-0 place-items-center rounded-full text-[11px] tabular-nums text-white',
                    correct ? 'bg-accent' : 'bg-warn',
                  ].join(' ')}
                >
                  {number}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-muted">{QUESTION_TYPE_LABELS[question.type]}</span>
                    <span
                      className={[
                        'rounded px-1.5 py-0.5 text-[10px]',
                        correct ? 'bg-accent-soft text-accent' : 'bg-warn-soft text-warn',
                      ].join(' ')}
                    >
                      {correct ? '正确' : '错误'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink">{question.prompt}</p>

                  <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-lg bg-paper px-3 py-2">
                      <dt className="text-[10px] text-muted">我的答案</dt>
                      <dd
                        className={[
                          'mt-0.5 break-all font-medium',
                          correct ? 'text-accent' : 'text-warn',
                        ].join(' ')}
                      >
                        {answer?.value?.trim() ? answer.value : '未作答'}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-paper px-3 py-2">
                      <dt className="text-[10px] text-muted">正确答案</dt>
                      <dd className="mt-0.5 break-all font-medium text-ink">
                        {question.type === 'tfng' ? question.answer.toUpperCase() : question.answer}
                      </dd>
                    </div>
                  </dl>

                  {hint && (
                    <p className="mt-2 rounded-lg border border-dashed border-warn/40 px-3 py-2 text-[11px] text-warn">
                      {spellingNote.replace('{hint}', hint)}
                    </p>
                  )}

                  {question.explanation && (
                    <p className="mt-3 text-xs leading-relaxed text-muted">{question.explanation}</p>
                  )}

                  {evidence && (
                    <details className="group mt-3 rounded-lg border border-line bg-paper/60 px-3 py-2">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] text-muted transition-colors hover:text-ink">
                        <span>
                          <span className="mr-1 inline-block transition-transform group-open:rotate-90">
                            ›
                          </span>
                          {evidence.label}
                          {question.evidence?.timeSec !== undefined && (
                            <span className="ml-2 tabular-nums text-muted/70">
                              ≈ {Math.round(question.evidence.timeSec)}s
                            </span>
                          )}
                        </span>
                        {test.subject === 'listening' && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.preventDefault()
                              speakLine(evidence.text)
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-2 py-0.5 text-[10px] text-muted hover:border-accent hover:text-accent"
                            aria-label="朗读这一句"
                          >
                            <Icon name="headphones" size={12} /> 听这句
                          </button>
                        )}
                      </summary>
                      <p className="passage mt-2 text-[13px] leading-relaxed">
                        {highlight(evidence.text, evidence.quote)}
                      </p>
                    </details>
                  )}

                  {!correct && (
                    <div className="mt-3 border-t border-line pt-3">
                      <p className="text-[10px] text-muted">这道题错在哪</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {(Object.keys(ERROR_REASON_LABELS) as ErrorReason[]).map((reason) => {
                          const active = reasonMap[question.id] === reason
                          return (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => void saveReason(question.id, active ? undefined : reason)}
                              className={[
                                'rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                                active
                                  ? 'border-accent bg-accent-soft text-accent'
                                  : 'border-line text-muted hover:border-accent/60 hover:text-ink',
                              ].join(' ')}
                            >
                              {ERROR_REASON_LABELS[reason]}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {visible.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line px-8 py-12 text-center">
          <p className="text-sm text-muted">没有需要复盘的错题。</p>
        </div>
      )}

      <p className="mt-6 text-center text-[11px] text-muted/70">
        {isListening
          ? '听力复盘的关键是回到原句：先听出信号词，再对照同义替换。'
          : '定位不到的题，回到原文用笔划一遍出题句，比直接看解析有效。'}
      </p>
    </div>
  )
}

function highlight(text: string, quote?: string) {
  const target = quote?.trim()
  if (!text || !target) return text
  const at = text.indexOf(target)
  if (at === -1) return text
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-sm bg-accent-soft px-0.5 text-ink">{target}</mark>
      {text.slice(at + target.length)}
    </>
  )
}
