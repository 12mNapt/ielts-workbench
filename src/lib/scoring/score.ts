import type { AttemptAnswer, Question, Subject } from '@/lib/types'
import { isNearMiss, normalize, normalizeTfng } from './normalize'
import { bandForRaw, LISTENING_BANDS, READING_ACADEMIC_BANDS } from './bands'

/**
 * 单题判定。纯函数，不依赖数据库与 React。
 */
export function scoreQuestion(question: Question, rawValue: string): boolean {
  const value = (rawValue ?? '').trim()
  if (!value) return false

  if (question.type === 'tfng') {
    const mine = normalizeTfng(value)
    const target = normalizeTfng(question.answer)
    return mine !== null && target !== null && mine === target
  }

  const mine = normalize(value)
  const accepted = [question.answer, ...(question.acceptable ?? [])].map(normalize)
  return accepted.includes(mine)
}

/** 复盘用：答错但只差一个字母时，提示疑似拼写错误 */
export function spellingHint(question: Question, rawValue: string): string | null {
  if (!rawValue || scoreQuestion(question, rawValue)) return null
  const accepted = [question.answer, ...(question.acceptable ?? [])]
  return accepted.some((a) => isNearMiss(rawValue, a)) ? question.answer : null
}

export interface ScoreResult {
  answers: AttemptAnswer[]
  rawScore: number
  band: number
}

export function scoreAttempt(
  questions: Question[],
  values: Record<string, string>,
  timeSpent: Record<string, number>,
  subject: Subject = 'reading',
): ScoreResult {
  const answers: AttemptAnswer[] = questions.map((q) => ({
    questionId: q.id,
    value: values[q.id] ?? '',
    correct: scoreQuestion(q, values[q.id] ?? ''),
    timeSpentMs: timeSpent[q.id] ?? 0,
  }))

  const rawScore = answers.filter((a) => a.correct).length
  const table = subject === 'listening' ? LISTENING_BANDS : READING_ACADEMIC_BANDS

  return { answers, rawScore, band: bandForRaw(rawScore, table) }
}

export function unansweredCount(questions: Question[], values: Record<string, string>): number {
  return questions.filter((q) => !(values[q.id] ?? '').trim()).length
}
