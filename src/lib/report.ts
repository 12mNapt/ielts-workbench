import { ERROR_REASON_LABELS } from '@/lib/types'
import type { ErrorReason, Subject } from '@/lib/types'

export interface StudyDay {
  key: string
  label: string
  attempts: number
  questions: number
}

export interface StudyModuleCounts {
  reading: number
  listening: number
  vocabReviews: number
  essays: number
  speaking: number
}

export interface StudyErrorReason {
  reason: ErrorReason
  label: string
  count: number
}

export interface StudyReport {
  days: StudyDay[]
  totals: { attempts: number; questions: number }
  modules: StudyModuleCounts
  errorReasons: StudyErrorReason[]
  advice: string[]
}

export interface StudyReportInput {
  attempts: { submittedAt: number; subject: Subject; total: number }[]
  errors: { reason: ErrorReason | null }[]
  vocab: { due: number; newCount: number; reviews: number }
  essays: number
  speaking: number
  drafts: number
  now?: number
}

const DAY = 24 * 60 * 60 * 1000
const REASON_ORDER: ErrorReason[] = ['vocab', 'locate', 'paraphrase', 'time', 'careless']

function startOfDay(ts: number): number {
  const date = new Date(ts)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function dayKey(ts: number): string {
  const date = new Date(ts)
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function dayLabel(ts: number): string {
  const date = new Date(ts)
  return `${date.getMonth() + 1}/${date.getDate()}`
}

/**
 * 纯函数：把本地数据聚合成 7 天学习趋势、模块强度、错因分布与下一步建议。
 * 不读 IndexedDB，便于单元测试。
 */
export function buildStudyReport(input: StudyReportInput, now = input.now ?? Date.now()): StudyReport {
  const todayStart = startOfDay(now)
  const days: StudyDay[] = []

  for (let i = 6; i >= 0; i -= 1) {
    const start = todayStart - i * DAY
    const end = start + DAY
    const inDay = input.attempts.filter((attempt) => attempt.submittedAt >= start && attempt.submittedAt < end)
    days.push({
      key: dayKey(start),
      label: dayLabel(start),
      attempts: inDay.length,
      questions: inDay.reduce((sum, attempt) => sum + attempt.total, 0),
    })
  }

  const weekAttempts = days.reduce((sum, day) => sum + day.attempts, 0)
  const weekQuestions = days.reduce((sum, day) => sum + day.questions, 0)

  const modules: StudyModuleCounts = {
    reading: input.attempts.filter((attempt) => attempt.subject === 'reading').length,
    listening: input.attempts.filter((attempt) => attempt.subject === 'listening').length,
    vocabReviews: input.vocab.reviews,
    essays: input.essays,
    speaking: input.speaking,
  }

  const counts = new Map<ErrorReason, number>()
  for (const error of input.errors) {
    if (!error.reason) continue
    counts.set(error.reason, (counts.get(error.reason) ?? 0) + 1)
  }
  const errorReasons = REASON_ORDER.filter((reason) => counts.has(reason))
    .map((reason) => ({ reason, label: ERROR_REASON_LABELS[reason], count: counts.get(reason) ?? 0 }))
    .sort((a, b) => b.count - a.count)

  const unmastered = input.errors.length
  const advice: string[] = []
  if (input.vocab.due > 0) {
    advice.push(`今天有 ${input.vocab.due} 个词到期，先花 5 分钟过一轮间隔复习。`)
  }
  if (unmastered > 0) {
    advice.push(`错题本还有 ${unmastered} 道未攻克，挑 2 道重做并标注错因。`)
  }
  if (input.drafts > 0) {
    advice.push(`${input.drafts} 篇作文草稿还没提交，补上自评或 AI 批改。`)
  }
  if (advice.length === 0) {
    advice.push(
      weekAttempts === 0
        ? '本周还没有练习记录，从一篇 20 分钟阅读开始。'
        : `本周完成 ${weekAttempts} 次练习，保持节奏，可以尝试听力或口语换换脑子。`,
    )
  }

  return {
    days,
    totals: { attempts: weekAttempts, questions: weekQuestions },
    modules,
    errorReasons,
    advice: advice.slice(0, 3),
  }
}
