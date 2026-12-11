import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { findWritingPrompt } from '@/content/writing'
import { saveDraft, getDraft, submitEssay } from '@/lib/db/writing'
import { BAND_STEPS, writingBand } from '@/lib/assessment/band'
import { countWords } from '@/lib/text'
import { WRITING_CRITERIA, type WritingCriterion } from '@/lib/types'
import { formatDuration } from '@/lib/format'

type RubricState = Record<WritingCriterion, number>

const DEFAULT_RUBRIC: RubricState = { ta: 6, cc: 6, lr: 6, gra: 6 }

export function WritingEditorPage() {
  const navigate = useNavigate()
  const { promptId } = useParams({ from: '/writing/$promptId' })
  const prompt = findWritingPrompt(promptId)

  const [content, setContent] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [rubric, setRubric] = useState<RubricState>(DEFAULT_RUBRIC)
  const [showSubmit, setShowSubmit] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  /* 载入草稿 */
  useEffect(() => {
    let alive = true
    if (!prompt) return
    getDraft(prompt.id).then((draft) => {
      if (!alive) return
      setContent(draft?.content ?? '')
      setSavedAt(draft?.updatedAt ?? null)
      setLoaded(true)
    })
    return () => {
      alive = false
    }
  }, [prompt])

  /* 计时 */
  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  /* 自动保存：输入后 1.2 秒写库 */
  useEffect(() => {
    if (!loaded || !prompt) return
    const handle = window.setTimeout(() => {
      void saveDraft(prompt.id, content).then(() => setSavedAt(Date.now()))
    }, 1200)
    return () => window.clearTimeout(handle)
  }, [content, loaded, prompt])

  const words = useMemo(() => countWords(content), [content])
  const band = useMemo(() => writingBand(rubric), [rubric])
  const canSubmit = content.trim().length >= 30 && !submitting

  const handleSubmit = useCallback(async () => {
    if (!prompt || !canSubmit) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const essay = await submitEssay({
        prompt,
        content,
        durationSec: elapsed,
        rubric: {
          ta: rubric.ta,
          cc: rubric.cc,
          lr: rubric.lr,
          gra: rubric.gra,
        },
      })
      await navigate({ to: '/writing/$essayId/review', params: { essayId: essay.id } })
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : String(error))
      setSubmitting(false)
    }
  }, [canSubmit, content, elapsed, navigate, prompt, rubric])

  if (!prompt) {
    return (
      <div className="mx-auto max-w-2xl px-10 py-16">
        <div className="rounded-2xl border border-warn/30 bg-warn-soft px-6 py-5 text-sm text-warn">
          没有找到这个写作题目。
          <Link to="/writing" className="ml-2 underline">
            返回写作列表
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-full max-w-4xl flex-col px-10 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="min-w-0">
          <Link to="/writing" className="text-xs text-muted hover:text-ink">
            ← 写作
          </Link>
          <h1 className="mt-1 truncate text-lg font-medium">
            Task {prompt.task} · {prompt.title}
          </h1>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted">
          <span className="tabular-nums">{formatDuration(elapsed)}</span>
          <span className="text-muted/60">|</span>
          <span className={['tabular-nums', words < prompt.minWords ? 'text-warn' : 'text-accent'].join(' ')}>
            {words} 词{words < prompt.minWords ? `（建议 ≥ ${prompt.minWords}）` : ''}
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <span className={['size-1.5 rounded-full', savedAt ? 'bg-accent' : 'bg-line'].join(' ')} />
            {savedAt ? '已自动保存' : '草稿会保存到本地'}
          </span>
        </div>
      </header>

      <div className="mt-5 rounded-2xl border border-line bg-paper/50 px-5 py-4 text-sm leading-relaxed text-ink/80">
        {prompt.prompt}
      </div>

      <div className="mt-4 flex flex-1 flex-col">
        <textarea
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder="在这里写作；草稿每 1.2 秒自动保存到本地…"
          spellCheck={false}
          className="min-h-[420px] w-full flex-1 resize-y rounded-2xl border border-line bg-panel px-6 py-5 text-[15px] leading-[1.85] text-ink outline-none transition-colors placeholder:text-muted/50 focus:border-accent"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] text-muted">
          限时建议 {prompt.recommendedMinutes} 分钟 · 最少 {prompt.minWords} 词（提交要求 ≥ 30 字符）
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void saveDraft(prompt.id, content).then(() => navigate({ to: '/writing' }))}
            className="rounded-xl border border-line bg-panel px-4 py-2.5 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
          >
            保存并退出
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => setShowSubmit(true)}
            className="rounded-xl bg-ink px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            提交并自评
          </button>
        </div>
      </div>

      {showSubmit && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/30 px-4">
          <div className="w-full max-w-xl rounded-3xl border border-line bg-panel px-7 py-6">
            <h2 className="text-lg font-medium">按四项标准自评</h2>
            <p className="mt-1 text-xs text-muted">
              参考写作评分标准给自己打分（0–9 分），系统取平均得到估算 Band。提交后可回看作文。
            </p>

            <div className="mt-5 space-y-4">
              {WRITING_CRITERIA.map((criterion) => (
                <div key={criterion.key}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">{criterion.label}</span>
                    <span className="tabular-nums text-accent">{rubric[criterion.key]}</span>
                  </div>
                  <input
                    type="range"
                    min={BAND_STEPS[0]}
                    max={BAND_STEPS[BAND_STEPS.length - 1]}
                    step={1}
                    value={rubric[criterion.key]}
                    onChange={(event) =>
                      setRubric((prev) => ({ ...prev, [criterion.key]: Number(event.target.value) }))
                    }
                    className="mt-2 w-full accent-[var(--color-accent)]"
                  />
                  <p className="mt-1 text-[11px] text-muted">{criterion.hint}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
              <span className="text-xs text-muted">估算 Band</span>
              <span className="text-xl font-semibold tabular-nums text-ink">{band.toFixed(1)}</span>
            </div>

            {submitError && <p className="mt-3 text-xs text-warn">提交失败：{submitError}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmit(false)}
                disabled={submitting}
                className="rounded-xl border border-line px-4 py-2.5 text-sm text-ink transition-colors hover:border-accent"
              >
                继续写
              </button>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => void handleSubmit()}
                className="rounded-xl bg-ink px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent disabled:opacity-40"
              >
                {submitting ? '提交中…' : '确认提交'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
