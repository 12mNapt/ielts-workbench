import { db, type DraftRow, type VocabWordRow } from './schema'
import type {
  AiFeedback,
  Attempt,
  AttemptAnswer,
  ContentPack,
  ErrorItem,
  ErrorReason,
  Essay,
  ListeningTest,
  PackFile,
  Question,
  ReadingTest,
  SpeakingSession,
  Subject,
  VocabPackMeta,
  VocabProgress,
} from '@/lib/types'
import { READING_CONTENT } from '@/content/reading'
import { LISTENING_CONTENT } from '@/content/listening'
import { PackValidationError, parsePack } from '@/lib/content/pack'
import { scoreAttempt } from '@/lib/scoring/score'

export const BUILTIN_PACK_ID = 'pack-builtin-v1'
export const BUILTIN_PACK_VERSION = '1.1.0'

/* ------------------------------------------------------------------ 初始化 */

export async function ensureSeeded(): Promise<void> {
  const pack = await db.packs.get(BUILTIN_PACK_ID)
  const listeningCount = await db.listeningTests.count()

  if (pack && listeningCount > 0) return

  await db.transaction(
    'rw',
    db.packs,
    db.tests,
    db.questions,
    db.listeningTests,
    db.listeningQuestions,
    async () => {
      await db.tests.bulkPut(READING_CONTENT.map((item) => item.test))
      await db.questions.bulkPut(READING_CONTENT.flatMap((item) => item.questions))

      if (listeningCount === 0) {
        await db.listeningTests.bulkPut(LISTENING_CONTENT.map((item) => item.test))
        await db.listeningQuestions.bulkPut(LISTENING_CONTENT.flatMap((item) => item.questions))
      }

      await db.packs.put({
        id: BUILTIN_PACK_ID,
        name: '内置示例题库',
        version: BUILTIN_PACK_VERSION,
        source: 'builtin',
        description: '原创示例套题：阅读 2 套 × 13 题、听力 2 套 × 10 题，离线可用。',
        installedAt: Date.now(),
      })
    },
  )
}

/* ------------------------------------------------------------------ 套题 */

export interface TestWithStats<T> {
  test: T
  attempts: number
  bestBand: number | null
  lastAttemptAt: number | null
}

function withStats<T extends { id: string }>(tests: T[], attempts: Attempt[]): TestWithStats<T>[] {
  return tests
    .map((test) => {
      const mine = attempts.filter((attempt) => attempt.testId === test.id)
      const bands = mine.map((attempt) => attempt.band)
      return {
        test,
        attempts: mine.length,
        bestBand: bands.length > 0 ? Math.max(...bands) : null,
        lastAttemptAt: mine.length > 0 ? Math.max(...mine.map((a) => a.submittedAt)) : null,
      }
    })
    .sort((a, b) => a.test.id.localeCompare(b.test.id))
}

export async function listReadingTests(): Promise<TestWithStats<ReadingTest>[]> {
  const [tests, attempts] = await Promise.all([db.tests.toArray(), db.attempts.toArray()])
  return withStats(
    tests.filter((test) => test.subject === 'reading'),
    attempts,
  )
}

export async function listListeningTests(): Promise<TestWithStats<ListeningTest>[]> {
  const [tests, attempts] = await Promise.all([db.listeningTests.toArray(), db.attempts.toArray()])
  return withStats(tests, attempts)
}

export async function getReadingTest(testId: string): Promise<ReadingTest | undefined> {
  return db.tests.get(testId)
}

export async function getListeningTest(testId: string): Promise<ListeningTest | undefined> {
  return db.listeningTests.get(testId)
}

export async function getQuestions(testId: string): Promise<Question[]> {
  const rows = await db.questions.where('testId').equals(testId).toArray()
  return rows.sort((a, b) => a.order - b.order)
}

export async function getListeningQuestions(testId: string): Promise<Question[]> {
  const rows = await db.listeningQuestions.where('testId').equals(testId).toArray()
  return rows.sort((a, b) => a.order - b.order)
}

export async function getQuestionsFor(subject: Subject, testId: string): Promise<Question[]> {
  return subject === 'listening' ? getListeningQuestions(testId) : getQuestions(testId)
}

/* ------------------------------------------------------------------ 练习提交 */

export interface SubmitInput {
  test: ReadingTest | ListeningTest
  questions: Question[]
  values: Record<string, string>
  timeSpent: Record<string, number>
  startedAt: number
}

export async function submitPractice(input: SubmitInput): Promise<Attempt> {
  const submittedAt = Date.now()
  const subject: Subject = input.test.subject
  const result = scoreAttempt(input.questions, input.values, input.timeSpent, subject)
  const attempt: Attempt = {
    id: crypto.randomUUID(),
    testId: input.test.id,
    subject,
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
      await upsertError(subject, question, attempt, answer)
    }
  })

  return attempt
}

async function upsertError(
  subject: Subject,
  question: Question,
  attempt: Attempt,
  answer: AttemptAnswer,
): Promise<void> {
  const existing = await db.errors.where('questionId').equals(question.id).first()
  if (existing) {
    await db.errors.put({
      ...existing,
      subject,
      attemptId: attempt.id,
      value: answer.value,
      answer: question.answer,
      mastered: false,
    })
    return
  }

  const item: ErrorItem = {
    id: crypto.randomUUID(),
    subject,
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
  subject: Subject
}

export async function listErrors(): Promise<ErrorWithContext[]> {
  const [errors, readingQuestions, listeningQuestions, tests, listeningTests, attempts] =
    await Promise.all([
      db.errors.toArray(),
      db.questions.toArray(),
      db.listeningQuestions.toArray(),
      db.tests.toArray(),
      db.listeningTests.toArray(),
      db.attempts.toArray(),
    ])
  const questionMap = new Map(
    [...readingQuestions, ...listeningQuestions].map((question) => [question.id, question]),
  )
  const testMap = new Map<string, string>(
    [...tests, ...listeningTests].map((test) => [test.id, test.title]),
  )
  const subjectMap = new Map<string, Subject>(
    attempts.map((attempt) => [attempt.id, attempt.subject ?? 'reading']),
  )

  return errors
    .map((error) => {
      const question = questionMap.get(error.questionId)
      if (!question) return null
      return {
        error,
        question,
        testTitle: testMap.get(error.testId) ?? '未知题源',
        subject: subjectMap.get(error.attemptId) ?? 'reading',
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
  return rows.filter((error) => !error.mastered).length
}

/* ------------------------------------------------------------------ 统计 */

export interface RecentAttempt {
  attempt: Attempt
  testTitle: string
  subject: Subject
}

export async function listRecentAttempts(limit = 5): Promise<RecentAttempt[]> {
  const [attempts, tests, listeningTests] = await Promise.all([
    db.attempts.toArray(),
    db.tests.toArray(),
    db.listeningTests.toArray(),
  ])
  const titleMap = new Map<string, string>([
    ...tests.map((test) => [test.id, test.title] as [string, string]),
    ...listeningTests.map((test) => [test.id, test.title] as [string, string]),
  ])

  return attempts
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .slice(0, limit)
    .map((attempt) => ({
      attempt,
      testTitle: titleMap.get(attempt.testId) ?? '未知题源',
      subject: attempt.subject ?? 'reading',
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
  const totalAnswered = attempts.reduce((sum, attempt) => sum + attempt.total, 0)
  const totalCorrect = attempts.reduce((sum, attempt) => sum + attempt.rawScore, 0)

  return {
    totalAttempts: attempts.length,
    avgAccuracy: totalAnswered > 0 ? totalCorrect / totalAnswered : 0,
    bestBand: attempts.length > 0 ? Math.max(...attempts.map((attempt) => attempt.band)) : null,
    unmasteredErrors: errors.filter((error) => !error.mastered).length,
  }
}

/* ------------------------------------------------------------------ 题库包 */

export interface PackSummary extends ContentPack {
  reading: number
  listening: number
  questions: number
}

export async function listPacks(): Promise<PackSummary[]> {
  const [packs, tests, listeningTests, questions, listeningQuestions] = await Promise.all([
    db.packs.toArray(),
    db.tests.toArray(),
    db.listeningTests.toArray(),
    db.questions.toArray(),
    db.listeningQuestions.toArray(),
  ])

  const belongs = (pack: ContentPack) => (test: { packId?: string }) =>
    test.packId === pack.id || (pack.id === BUILTIN_PACK_ID && !test.packId)

  return packs
    .map((pack) => {
      const readingTests = tests.filter(belongs(pack))
      const listeningPackTests = listeningTests.filter(belongs(pack))
      const readingIds = new Set(readingTests.map((test) => test.id))
      const listeningIds = new Set(listeningPackTests.map((test) => test.id))
      return {
        ...pack,
        reading: readingTests.length,
        listening: listeningPackTests.length,
        questions:
          questions.filter((question) => readingIds.has(question.testId)).length +
          listeningQuestions.filter((question) => listeningIds.has(question.testId)).length,
      }
    })
    .sort((a, b) => (a.source === 'builtin' ? -1 : b.source === 'builtin' ? 1 : 0))
}

export interface ImportPackResult {
  pack: PackSummary
  replaced: boolean
  warnings: string[]
}

export async function importPack(raw: unknown): Promise<ImportPackResult> {
  const validated = parsePack(raw)
  const packId = validated.meta.id
  if (packId === BUILTIN_PACK_ID) {
    throw new Error('题库包 id 不能与内置题库相同')
  }
  const replaced = Boolean(await db.packs.get(packId))

  if (replaced) {
    /* 同 id 重新导入只替换题目内容，保留已有练习记录与错题（问题 id 不变即可继续复盘） */
    const [oldReading, oldListening] = await Promise.all([
      db.tests.where('packId').equals(packId).toArray(),
      db.listeningTests.where('packId').equals(packId).toArray(),
    ])
    const oldReadingIds = oldReading.map((test) => test.id)
    const oldListeningIds = oldListening.map((test) => test.id)

    await db.transaction(
      'rw',
      [db.tests, db.questions, db.listeningTests, db.listeningQuestions],
      async () => {
        for (const testId of [...oldReadingIds, ...oldListeningIds]) {
          await db.questions.where('testId').equals(testId).delete()
          await db.listeningQuestions.where('testId').equals(testId).delete()
        }
        await db.tests.bulkDelete(oldReadingIds)
        await db.listeningTests.bulkDelete(oldListeningIds)
      },
    )
  }

  await db.transaction(
    'rw',
    db.packs,
    db.tests,
    db.questions,
    db.listeningTests,
    db.listeningQuestions,
    async () => {
      await db.packs.put({
        id: packId,
        name: validated.meta.name,
        version: validated.meta.version,
        source: 'imported',
        description: validated.meta.description,
        license: validated.meta.license,
        installedAt: Date.now(),
      })
      if (validated.reading.length > 0) {
        await db.tests.bulkPut(validated.reading.map((item) => item.test))
        await db.questions.bulkPut(validated.reading.flatMap((item) => item.questions))
      }
      if (validated.listening.length > 0) {
        await db.listeningTests.bulkPut(validated.listening.map((item) => item.test))
        await db.listeningQuestions.bulkPut(validated.listening.flatMap((item) => item.questions))
      }
    },
  )

  await pruneOrphanErrors()

  const packs = await listPacks()
  const pack = packs.find((row) => row.id === packId)
  if (!pack) throw new Error('导入后未能读取题库包')
  return { pack, replaced, warnings: validated.warnings }
}

/* 题目被替换后，指向已删除题目的错题会读不到上下文，这里统一清掉 */
async function pruneOrphanErrors(): Promise<void> {
  const [errors, readingQuestions, listeningQuestions] = await Promise.all([
    db.errors.toArray(),
    db.questions.toArray(),
    db.listeningQuestions.toArray(),
  ])
  const validIds = new Set(
    [...readingQuestions, ...listeningQuestions].map((question) => question.id),
  )
  const stale = errors.filter((error) => !validIds.has(error.questionId)).map((error) => error.id)
  if (stale.length > 0) await db.errors.bulkDelete(stale)
}

async function deletePackData(packId: string): Promise<void> {
  const [tests, listeningTests] = await Promise.all([
    db.tests.toArray(),
    db.listeningTests.toArray(),
  ])
  const ids = [
    ...tests.filter((test) => test.packId === packId).map((test) => test.id),
    ...listeningTests.filter((test) => test.packId === packId).map((test) => test.id),
  ]

  if (ids.length === 0) {
    await db.packs.delete(packId)
    return
  }

  /* errors 表没有 testId 索引，只能先收集题目 id，再按 questionId 清理 */
  const [readingQuestions, listeningQuestions] = await Promise.all([
    db.questions.where('testId').anyOf(ids).toArray(),
    db.listeningQuestions.where('testId').anyOf(ids).toArray(),
  ])
  const questionIds = [...readingQuestions, ...listeningQuestions].map((question) => question.id)

  await db.transaction(
    'rw',
    [
      db.packs,
      db.tests,
      db.questions,
      db.listeningTests,
      db.listeningQuestions,
      db.attempts,
      db.errors,
    ],
    async () => {
      const attempts = await db.attempts.where('testId').anyOf(ids).primaryKeys()
      await db.questions.where('testId').anyOf(ids).delete()
      await db.listeningQuestions.where('testId').anyOf(ids).delete()
      await db.tests.bulkDelete(ids)
      await db.listeningTests.bulkDelete(ids)
      await db.attempts.bulkDelete(attempts)
      if (questionIds.length > 0) {
        await db.errors.where('questionId').anyOf(questionIds).delete()
      }
      await db.packs.delete(packId)
    },
  )
}

export async function deletePack(packId: string): Promise<void> {
  if (packId === BUILTIN_PACK_ID) throw new Error('内置题库不能删除')
  await deletePackData(packId)
}

export async function exportPack(packId: string): Promise<PackFile> {
  const [pack, tests, listeningTests, questions, listeningQuestions] = await Promise.all([
    db.packs.get(packId),
    db.tests.toArray(),
    db.listeningTests.toArray(),
    db.questions.toArray(),
    db.listeningQuestions.toArray(),
  ])
  if (!pack) throw new Error('题库包不存在')

  const readingTests = tests.filter((test) => test.packId === packId)
  const listeningPackTests = listeningTests.filter((test) => test.packId === packId)
  const sortedQuestions = (rows: Question[], testId: string) =>
    rows
      .filter((question) => question.testId === testId)
      .sort((a, b) => a.order - b.order)

  return {
    app: 'ielts-workbench-pack',
    schemaVersion: 1,
    id: pack.id,
    name: pack.name,
    version: pack.version,
    description: pack.description,
    license: pack.license,
    tests: [
      ...readingTests.map((test) => ({
        test,
        questions: sortedQuestions(questions, test.id),
      })),
      ...listeningPackTests.map((test) => ({
        test,
        questions: sortedQuestions(listeningQuestions, test.id),
      })),
    ],
  }
}

/* ------------------------------------------------------------------ 备份 */

export async function exportBackup() {
  const [
    packs,
    tests,
    questions,
    listeningTests,
    listeningQuestions,
    attempts,
    errors,
    vocabProgress,
    essays,
    speakingSessions,
    drafts,
    vocabPacks,
    vocabWords,
    feedbacks,
  ] = await Promise.all([
    db.packs.toArray(),
    db.tests.toArray(),
    db.questions.toArray(),
    db.listeningTests.toArray(),
    db.listeningQuestions.toArray(),
    db.attempts.toArray(),
    db.errors.toArray(),
    db.vocabProgress.toArray(),
    db.essays.toArray(),
    db.speakingSessions.toArray(),
    db.drafts.toArray(),
    db.vocabPacks.toArray(),
    db.vocabWords.toArray(),
    db.feedbacks.toArray(),
  ])

  return {
    app: 'ielts-workbench',
    schemaVersion: 4,
    exportedAt: new Date().toISOString(),
    counts: {
      packs: packs.length,
      tests: tests.length,
      questions: questions.length,
      listeningTests: listeningTests.length,
      listeningQuestions: listeningQuestions.length,
      attempts: attempts.length,
      errors: errors.length,
      vocabProgress: vocabProgress.length,
      essays: essays.length,
      speakingSessions: speakingSessions.length,
      drafts: drafts.length,
      vocabPacks: vocabPacks.length,
      vocabWords: vocabWords.length,
      feedbacks: feedbacks.length,
    },
    data: {
      packs,
      tests,
      questions,
      listeningTests,
      listeningQuestions,
      attempts,
      errors,
      vocabProgress,
      essays,
      speakingSessions,
      drafts,
      vocabPacks,
      vocabWords,
      feedbacks,
    },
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
    listeningTests?: ListeningTest[]
    listeningQuestions?: Question[]
    attempts: Attempt[]
    errors: ErrorItem[]
    vocabProgress?: VocabProgress[]
    essays?: Essay[]
    speakingSessions?: SpeakingSession[]
    drafts?: DraftRow[]
    vocabPacks?: VocabPackMeta[]
    vocabWords?: VocabWordRow[]
    feedbacks?: AiFeedback[]
  }
}

/**
 * 导入备份。按主键 bulkPut 合并：同 id 覆盖、新 id 追加，不做删除。
 * 只接受本工作台导出的结构，避免误导入把库写脏。兼容 v1（无听力字段）。
 */
export async function importBackup(
  raw: unknown,
): Promise<{ attempts: number; errors: number; vocabWords: number; feedbacks: number }> {
  if (!raw || typeof raw !== 'object') throw new Error('文件内容不是有效的 JSON 对象')

  const payload = raw as Partial<BackupPayload>
  if (payload.app !== 'ielts-workbench') throw new Error('这不是本工作台导出的备份文件')

  const data = payload.data
  if (!data || typeof data !== 'object') throw new Error('备份文件缺少 data 字段')

  const packs = Array.isArray(data.packs) ? data.packs : []
  const tests = Array.isArray(data.tests) ? data.tests : []
  const questions = Array.isArray(data.questions) ? data.questions : []
  const listeningTests = Array.isArray(data.listeningTests) ? data.listeningTests : []
  const listeningQuestions = Array.isArray(data.listeningQuestions) ? data.listeningQuestions : []
  const attempts = Array.isArray(data.attempts) ? data.attempts : []
  const errors = Array.isArray(data.errors) ? data.errors : []
  const vocabProgress = Array.isArray(data.vocabProgress) ? data.vocabProgress : []
  const essays = Array.isArray(data.essays) ? data.essays : []
  const speakingSessions = Array.isArray(data.speakingSessions) ? data.speakingSessions : []
  const drafts = Array.isArray(data.drafts) ? data.drafts : []
  const vocabPacks = Array.isArray(data.vocabPacks) ? data.vocabPacks : []
  const vocabWords = Array.isArray(data.vocabWords) ? data.vocabWords : []
  const feedbacks = Array.isArray(data.feedbacks) ? data.feedbacks : []

  if (tests.length === 0 && listeningTests.length === 0) {
    throw new Error('备份文件里没有题目数据')
  }

  await db.transaction(
    'rw',
    [
      db.packs,
      db.tests,
      db.questions,
      db.listeningTests,
      db.listeningQuestions,
      db.attempts,
      db.errors,
      db.vocabProgress,
      db.essays,
      db.speakingSessions,
      db.drafts,
      db.vocabPacks,
      db.vocabWords,
      db.feedbacks,
    ],
    async () => {
      if (packs.length > 0) await db.packs.bulkPut(packs)
      if (tests.length > 0) await db.tests.bulkPut(tests)
      if (questions.length > 0) await db.questions.bulkPut(questions)
      if (listeningTests.length > 0) await db.listeningTests.bulkPut(listeningTests)
      if (listeningQuestions.length > 0) await db.listeningQuestions.bulkPut(listeningQuestions)
      if (attempts.length > 0) await db.attempts.bulkPut(attempts)
      if (errors.length > 0) await db.errors.bulkPut(errors)
      if (vocabProgress.length > 0) await db.vocabProgress.bulkPut(vocabProgress)
      if (essays.length > 0) await db.essays.bulkPut(essays)
      if (speakingSessions.length > 0) await db.speakingSessions.bulkPut(speakingSessions)
      if (drafts.length > 0) await db.drafts.bulkPut(drafts)
      if (vocabPacks.length > 0) await db.vocabPacks.bulkPut(vocabPacks)
      if (vocabWords.length > 0) await db.vocabWords.bulkPut(vocabWords)
      if (feedbacks.length > 0) await db.feedbacks.bulkPut(feedbacks)
    },
  )

  return {
    attempts: attempts.length,
    errors: errors.length,
    vocabWords: vocabWords.length,
    feedbacks: feedbacks.length,
  }
}

export async function wipeAll(): Promise<void> {
  await db.delete()
}
