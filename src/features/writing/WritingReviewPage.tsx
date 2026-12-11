import { useEffect, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { getEssay } from '@/lib/db/writing'
import { WRITING_CRITERIA, type Essay } from '@/lib/types'
import { formatDateTime, formatDuration } from '@/lib/format'

export function WritingReviewPage() {
  const { essayId } = useParams({ from: '/writing/$essayId/review' })
  const [essay, setEssay] = useState<Essay | null | undefined>(undefined)

  useEffect(() => {
    let alive = true
    getEssay(essayId).then((row) => {
      if (alive) setEssay(row ?? null)
    })
    return () => {
      alive = false
    }
  }, [essayId])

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
            <p className="text-[11px] text-muted">估算 Band</p>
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
        这是基于自评的估算，不代表官方评分。想更接近真实水平，可以找老师或作文批改服务对照四项标准复核。
      </p>
    </div>
  )
}
