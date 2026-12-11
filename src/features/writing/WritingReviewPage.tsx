import { useEffect, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { getEssay, getEssayFeedback, saveEssayFeedback } from '@/lib/db/writing'
import { getAiConfig, isAiConfigured } from '@/lib/db/settings'
import { WRITING_CRITERIA, type AiConfig, type AiCriteriaScores, type AiFeedback, type Essay } from '@/lib/types'
import { WRITING_PROMPTS } from '@/content/writing'
import { describeAiError, requestAiFeedback } from '@/lib/ai/client'
import { usageSummary } from '@/lib/ai/cost'
import { formatDateTime, formatDuration } from '@/lib/format'

const SUGGESTION_LABELS: Record<string, string> = {
  grammar: '语法',
  lexis: '词汇',
  coherence: '衔接',
  task: '任务',
}

/** 自评标准键 → AI 四项标准键 */
const CRITERION_TO_AI: Record<string, keyof AiCriteriaScores> = {
  ta: 'task',
  cc: 'coherence',
  lr: 'lexis',
  gra: 'grammar',
}

export function WritingReviewPage() {
  const { essayId } = useParams({ from: '/writing/$essayId/review' })
  const [essay, setEssay] = useState<Essay | null | undefined>(undefined)
  const [ai, setAi] = useState<AiConfig | null>(null)
  const [feedback, setFeedback] = useState<AiFeedback | null>(null)
  const [asking, setAsking] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    Promise.all([getEssay(essayId), getEssayFeedback(essayId), getAiConfig()]).then(([row, fb, config]) => {
      if (!alive) return
      setEssay(row ?? null)
      setFeedback(fb ?? null)
      setAi(config)
    })
    return () => {
      alive = false
    }
  }, [essayId])

  async function askAi() {
    if (!essay || !ai) return
    const prompt = WRITING_PROMPTS.find((item) => item.id === essay.promptId)
    if (!prompt) {
      setAiError('题目信息缺失，无法请求批改。')
      return
    }
    setAsking(true)
    setAiError(null)
    try {
      const result = await requestAiFeedback(ai, {
        task: essay.task,
        promptTitle: essay.promptTitle,
        promptText: prompt.prompt,
        essay: essay.content,
        wordCount: essay.wordCount,
        minWords: prompt.minWords,
      })
      const saved = await saveEssayFeedback(essay.id, result.payload, result.model, result.usage)
      setFeedback(saved)
    } catch (error) {
      setAiError(`AI 批改未完成，已保留自评结果：${describeAiError(error)}`)
    } finally {
      setAsking(false)
    }
  }

  if (essay === undefined) {
    return (
      <div className="mx-auto max-w-3xl px-10 py-16">
        <p className="text-sm text-muted">正在载入作文…</p>
      </div>
    )
  }

  if (essay === null) {
    return (
      <div className="mx-auto max-w-3xl px-10 py-16">
        <div className="rounded-2xl border border-warn/30 bg-warn-soft px-6 py-5 text-sm text-warn">
          没有找到这篇作文。
          <Link to="/writing" className="ml-2 underline">
            返回写作列表
          </Link>
        </div>
      </div>
    )
  }

  const configured = ai ? isAiConfigured(ai) : false

  return (
    <div className="mx-auto max-w-3xl px-10 py-10">
      <header className="mb-6 flex items-center justify-between text-xs text-muted">
        <Link to="/writing" className="hover:text-ink">
          ← 写作
        </Link>
        <Link to="/writing/$promptId" params={{ promptId: essay.promptId }} className="text-accent hover:underline">
          再写一次 →
        </Link>
      </header>

      <section className="rounded-3xl border border-line bg-panel px-8 py-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.18em] text-muted">WRITING SELF-ASSESSMENT</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">{essay.promptTitle}</h1>
            <p className="mt-2 text-xs text-muted">
              Task {essay.task} · {formatDateTime(essay.submittedAt)} · 用时 {formatDuration(essay.durationSec)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-muted">自评 Band</p>
            <p className="text-4xl font-semibold tabular-nums text-ink">{essay.band.toFixed(1)}</p>
            <p className="mt-1 text-[11px] text-muted">{essay.wordCount} 词</p>
          </div>
        </div>

        <div className="mt-6 space-y-3 border-t border-line pt-5">
          {WRITING_CRITERIA.map((criterion) => {
            const score = essay.rubric[criterion.key]
            return (
              <div key={criterion.key} className="flex items-center gap-3">
                <span className="w-36 shrink-0 text-xs text-muted">{criterion.label}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(score / 9) * 100}%` }} />
                </div>
                <span className="w-6 text-right text-xs tabular-nums text-ink">{score}</span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-line bg-panel px-8 py-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.18em] text-muted">AI EXAMINER</p>
            <h2 className="mt-1 text-lg font-medium tracking-tight">AI 批改</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              {feedback
                ? `由 ${feedback.model} 批改 · ${formatDateTime(feedback.createdAt)}${feedback.usage ? ` · ${usageSummary(feedback.usage)}` : ''}`
                : '接入你自己的 AI 接口后，会按官方四项标准批改并给出逐句修改建议。'}
            </p>
          </div>
          {configured && (
            <button
              type="button"
              onClick={() => void askAi()}
              disabled={asking}
              className="shrink-0 rounded-xl bg-ink px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-accent disabled:opacity-60"
            >
              {asking ? '批改中…' : feedback ? '重新批改' : '请求 AI 批改'}
            </button>
          )}
        </div>

        {!configured && (
          <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-xs leading-relaxed text-muted">
            还没有配置 AI 接口。
            <Link to="/settings" className="mx-1 text-accent hover:underline">
              去设置 → AI 批改
            </Link>
            填入 Base URL、模型和 Key 即可使用；Key 只保存在本机浏览器。
          </p>
        )}

        {aiError && (
          <p className="mt-4 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-xs leading-relaxed text-warn">
            {aiError}
          </p>
        )}

        {feedback && (
          <div className="mt-5 space-y-5 border-t border-line pt-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="text-right">
                <p className="text-[11px] text-muted">AI 估算 Band</p>
                <p className="text-4xl font-semibold tabular-nums text-ink">{feedback.overall.toFixed(1)}</p>
              </div>
              <div className="min-w-[260px] flex-1 space-y-2">
                {WRITING_CRITERIA.map((criterion) => {
                  const score = feedback.criteria[CRITERION_TO_AI[criterion.key]]
                  return (
                    <div key={criterion.key} className="flex items-center gap-3">
                      <span className="w-36 shrink-0 text-[11px] text-muted">{criterion.label}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full bg-ink" style={{ width: `${(score / 9) * 100}%` }} />
                      </div>
                      <span className="w-6 text-right text-[11px] tabular-nums text-ink">{score}</span>
                    </div>
                  )
                })}
              </div>
            </div>

            {feedback.summary && <p className="text-sm leading-relaxed text-ink/90">{feedback.summary}</p>}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] tracking-[0.12em] text-muted">STAYS</p>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink/85">
                  {feedback.strengths.map((line, index) => (
                    <li key={index}>· {line}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-muted">IMPROVE</p>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink/85">
                  {feedback.improvements.map((line, index) => (
                    <li key={index}>· {line}</li>
                  ))}
                </ul>
              </div>
            </div>

            {feedback.suggestions.length > 0 && (
              <div>
                <p className="text-[11px] tracking-[0.12em] text-muted">逐句建议</p>
                <ul className="mt-3 space-y-3">
                  {feedback.suggestions.map((item, index) => (
                    <li key={index} className="rounded-xl border border-line/70 bg-paper/50 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">
                          {SUGGESTION_LABELS[item.type] ?? item.type}
                        </span>
                        {item.quote && (
                          <span className="truncate text-[11px] italic text-muted">“{item.quote}”</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink/85">{item.issue}</p>
                      <p className="mt-1 text-xs leading-relaxed text-accent">→ {item.suggestion}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-3xl border border-line bg-panel px-8 py-7">
        <h2 className="mb-4 text-xs tracking-[0.18em] text-muted">ESSAY</h2>
        <div className="space-y-4 text-[15px] leading-[1.9] text-ink/90">
          {essay.content.split(/\n{2,}/).map((paragraph, index) => (
            <p key={index} className="whitespace-pre-wrap">
              {paragraph}
            </p>
          ))}
        </div>
      </section>

      <p className="mt-6 text-xs leading-relaxed text-muted/80">
        自评 Band 由提交时的四项打分换算；AI Band 由你配置的模型按内置考官 prompt 给出，仅供参考，不代表官方评分。
        请求失败时不会影响已有的自评与作文内容。
      </p>
    </div>
  )
}
