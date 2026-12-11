import { db } from './schema'
import type {
  Attempt,
  AttemptAnswer,
  ContentPack,
  ErrorItem,
  ErrorReason,
  Question,
  ReadingTest,
} from '@/lib/types'
import { READING_CONTENT } from '@/content/reading'
import { scoreAttempt } from '@/lib/scoring/score'

export const BUILTIN_PACK_ID = 'pack-builtin-v1'

/* ------------------------------------------------------------------ 初始化 */

export async function ensureSeeded(): Promise<void> {
  const pack = await db.packs.get(BUILTIN_PACK_ID)
  if (pack) return

  await db.transaction('rw', db.packs, db.tests, db.questions, async () => {
    await db.tests.bulkPut(READING_CONTENT.map((item) => item.test))
    await db.questions.bulkPut(READING_CONTENT.flatMap((item) => item.questions))
    await db.packs.put({
      id: BUILTIN_PACK_ID,
      name: '内置示例题库',
      version: '1.0.0',
      installedAt: Date.now(),
    })
  })
}

/* ------------------------------------------------------------------ 阅读 */

export interface TestWithStats {
  test: ReadingTest
  attempts: number
  bestBand: number | null
  lastAttemptAt: number | null
}

export async function listReadingTests(): Promise<TestWithStats[]> {
  const [tests, attempts] = await Promise.all([
    db.tests.where('subject').equals('reading').toArray(),
    db.attempts.toArray(),
  ])

  return tests
    .map((test) => {
      const mine = attempts.filter((a) => a.testId === test.id)
      const bands = mine.map((a) => a.band)
      return {
        test,
        attempts: mine.length,
        bestBand: bands.length ? Math.max(...bands) : null,
        lastAttemptAt: mine.length ? Math.max(...mine.map((a) => a.submittedAt)) : null,
      }
    })
    .sort((a, b) => a.test.id.localeCompare(b.test.id))
}

export async function getReadingTest(testId: string): Promise<ReadingTest | undefined> {
  return db.tests.get(testId)
}

export async function getQuestions(testId: string): Promise<Question[]> {
  const rows = await db.questions.where('testId').equals(testId).toArray()
  return rows.sort((a, b) => a.order - b.order)
}

export interface SubmitInput {
  test: ReadingTest
  questions: Question[]
  values: Record<string, string>
  timeSpent: Record<string, number>
  startedAt: number
}

export async function submitPractice(input: SubmitInput): Promise<Attempt> {
  const submittedAt = Date.now()
  const result = scoreAttempt(input.questions, input.values, input.timeSpent, 'reading')
  const attempt: Attempt = {
    id: crypto.randomUUID(),
    testId: input.test.id,
    mode: 'practice',
    startedAt: input.startedAt,
    submittedAt,
    durationSec: Math.min(
      Math.round((submittedAt - input.startedAt) / 1000),
      input.test.durationSec,
    ),
    rawScore: result.rawScore,
    total: input.questions.length,
    band: result.band,
    answers: result.answers,
  }

  await db.transaction('rw', db.attempts, db.errors, async () => {
    await db.attempts.put(attempt)

    for (const answer of result.answers) {
      if (answer.correct) continue
      const question = input.questions.find((q) => q.id === answer.questionId)
      if (!question) continue
      await upsertError(question, attempt, answer)
    }
  })

  return attempt
}

async function upsertError(
  question: Question,
  attempt: Attempt,
  answer: AttemptAnswer,
): Promise<void> {
  const existing = await db.errors.where('questionId').equals(question.id).first()
  if (existing) {
    await db.errors.put({
      ...existing,
      attemptId: attempt.id,
      value: answer.value,
      answer: question.answer,
      mastered: false,
    })
    return
  }

  const item: ErrorItem = {
    id: crypto.randomUUID(),
    subject: 'reading',
    questionId: question.id,
    attemptId: attempt.id,
    testId: question.testId,
    value: answer.value,
    answer: question.answer,
    note: '',
    reviewCount: 0,
    mastered: false,
    createdAt: Date.now(),
  }
  await db.errors.put(item)
}

export async function getAttempt(attemptId: string): Promise<Attempt | undefined> {
  return db.attempts.get(attemptId)
}

/* ------------------------------------------------------------------ 错题 */

export interface ErrorWithContext {
  error: ErrorItem
  question: Question
  testTitle: string
}

export async function listErrors(): Promise<ErrorWithContext[]> {
  const [errors, questions, tests] = await Promise.all([
    db.errors.toArray(),
    db.questions.toArray(),
    db.tests.toArray(),
  ])
  const questionMap = new Map(questions.map((q) => [q.id, q]))
  const testMap = new Map(tests.map((t) => [t.id, t]))

  return errors
    .map((error) => {
      const question = questionMap.get(error.questionId)
      if (!question) return null
      return {
        error,
        question,
        testTitle: testMap.get(error.testId)?.title ?? '未知题源',
      }
    })
    .filter((row): row is ErrorWithContext => row !== null)
    .sort((a, b) => b.error.createdAt - a.error.createdAt)
}

export async function setErrorReason(id: string, reason: ErrorReason | undefined): Promise<void> {
  await db.errors.update(id, { errorReason: reason })
}

export async function setErrorNote(id: string, note: string): Promise<void> {
  await db.errors.update(id, { note })
}

export async function setErrorMastered(id: string, mastered: boolean): Promise<void> {
  await db.errors.update(id, { mastered })
}

export async function countUnmasteredErrors(): Promise<number> {
  const rows = await db.errors.toArray()
  return rows.filter((e) => !e.mastered).length
}

/* ------------------------------------------------------------------ 统计 */

export interface RecentAttempt {
  attempt: Attempt
  testTitle: string
}

export async function listRecentAttempts(limit = 5): Promise<RecentAttempt[]> {
  const [attempts, tests] = await Promise.all([db.attempts.toArray(), db.tests.toArray()])
  const testMap = new Map(tests.map((t) => [t.id, t]))

  return attempts
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .slice(0, limit)
    .map((attempt) => ({
      attempt,
      testTitle: testMap.get(attempt.testId)?.title ?? '未知题源',
    }))
}

export interface Overview {
  totalAttempts: number
  avgAccuracy: number
  bestBand: number | null
  unmasteredErrors: number
}

export async function getOverview(): Promise<Overview> {
  const [attempts, errors] = await Promise.all([db.attempts.toArray(), db.errors.toArray()])
  const totalAnswered = attempts.reduce((sum, a) => sum + a.total, 0)
  const totalCorrect = attempts.reduce((sum, a) => sum + a.rawScore, 0)

  return {
    totalAttempts: attempts.length,
    avgAccuracy: totalAnswered ? totalCorrect / totalAnswered : 0,
    bestBand: attempts.length ? Math.max(...attempts.map((a) => a.band)) : null,
    unmasteredErrors: errors.filter((e) => !e.mastered).length,
  }
}

/* ------------------------------------------------------------------ 备份 */

export async function exportBackup() {
  const [packs, tests, questions, attempts, errors] = await Promise.all([
    db.packs.toArray(),
    db.tests.toArray(),
    db.questions.toArray(),
    db.attempts.toArray(),
    db.errors.toArray(),
  ])

  return {
    app: 'ielts-workbench',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    counts: {
      packs: packs.length,
      tests: tests.length,
      questions: questions.length,
      attempts: attempts.length,
      errors: errors.length,
    },
    data: { packs, tests, questions, attempts, errors },
  }
}

export interface BackupPayload {
  app: 'ielts-workbench'
  schemaVersion: number
  exportedAt: string
  counts: Record<string, number>
  data: {
    packs: ContentPack[]
    tests: ReadingTest[]
    questions: Question[]
    attempts: Attempt[]
    errors: ErrorItem[]
  }
}

/**
 * 导入备份。按主键 bulkPut 合并：同 id 覆盖、新 id 追加，不做删除。
 * 只接受本工作台导出的结构，避免误导入把库写脏。
 */
export async function importBackup(raw: unknown): Promise<{ attempts: number; errors: number }> {
  if (!raw || typeof raw !== 'object') throw new Error('文件内容不是有效的 JSON 对象')

  const payload = raw as Partial<BackupPayload>
  if (payload.app !== 'ielts-workbench') throw new Error('这不是本工作台导出的备份文件')

  const data = payload.data
  if (!data || typeof data !== 'object') throw new Error('备份文件缺少 data 字段')

  const packs = Array.isArray(data.packs) ? data.packs : []
  const tests = Array.isArray(data.tests) ? data.tests : []
  const questions = Array.isArray(data.questions) ? data.questions : []
  const attempts = Array.isArray(data.attempts) ? data.attempts : []
  const errors = Array.isArray(data.errors) ? data.errors : []

  if (tests.length === 0) throw new Error('备份文件里没有题目数据')

  await db.transaction('rw', db.packs, db.tests, db.questions, db.attempts, db.errors, async () => {
    if (packs.length) await db.packs.bulkPut(packs)
    await db.tests.bulkPut(tests)
    await db.questions.bulkPut(questions)
    if (attempts.length) await db.attempts.bulkPut(attempts)
    if (errors.length) await db.errors.bulkPut(errors)
  })

  return { attempts: attempts.length, errors: errors.length }
}

export async function wipeAll(): Promise<void> {
  await db.delete()
}
