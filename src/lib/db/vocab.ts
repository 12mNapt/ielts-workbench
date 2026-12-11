import { VOCABULARY } from '@/content/vocabulary'
import { MAX_BOX, scheduleVocab } from '@/lib/vocab/srs'
import type { VocabProgress, VocabRating, VocabWord } from '@/lib/types'
import { db } from './schema'

export interface VocabRow {
  word: VocabWord
  progress?: VocabProgress
}

export interface VocabStats {
  total: number
  due: number
  newCount: number
  mastered: number
  reviews: number
}

/** 词库 + 复习进度合并视图（词库来自内置内容，进度来自 IndexedDB）。 */
export async function listVocab(): Promise<VocabRow[]> {
  const progress = await db.vocabProgress.toArray()
  const byWord = new Map(progress.map((row) => [row.wordId, row]))
  return VOCABULARY.map((word) => ({ word, progress: byWord.get(word.id) }))
}

export async function getVocabStats(now = Date.now()): Promise<VocabStats> {
  const progress = await db.vocabProgress.toArray()
  return {
    total: VOCABULARY.length,
    due: progress.filter((row) => row.dueAt <= now).length,
    newCount: VOCABULARY.length - progress.length,
    mastered: progress.filter((row) => row.box >= MAX_BOX - 1).length,
    reviews: progress.reduce((sum, row) => sum + row.reviews, 0),
  }
}

/**
 * 复习队列：到期的词优先，其后是新词（无进度），不足时按字母序补齐。
 * 这样第一次打开词汇模块也能直接开始，而不是空队列。
 */
export async function getDueWords(limit = 10, now = Date.now()): Promise<VocabRow[]> {
  const progress = await db.vocabProgress.toArray()
  const byWord = new Map(progress.map((row) => [row.wordId, row]))
  const due = VOCABULARY.filter((word) => {
    const row = byWord.get(word.id)
    return row !== undefined && row.dueAt <= now
  })
  const fresh = VOCABULARY.filter((word) => !byWord.has(word.id))
  const seen = new Set([...due, ...fresh].map((word) => word.id))
  const rest = VOCABULARY.filter((word) => !seen.has(word.id))

  return [...due, ...fresh, ...rest]
    .slice(0, limit)
    .map((word) => ({ word, progress: byWord.get(word.id) }))
}

/** 记录一次复习评分，更新间隔。 */
export async function reviewVocab(
  wordId: string,
  rating: VocabRating,
  now = Date.now(),
): Promise<VocabProgress> {
  const word = VOCABULARY.find((item) => item.id === wordId)
  if (!word) throw new Error('词条不存在')

  const current = await db.vocabProgress.get(wordId)
  const schedule = scheduleVocab(current?.box ?? 0, rating, current?.lapses ?? 0, now)

  const next: VocabProgress = {
    wordId,
    box: schedule.box,
    dueAt: schedule.dueAt,
    lastReviewedAt: now,
    reviews: (current?.reviews ?? 0) + 1,
    lapses: schedule.lapses,
  }

  await db.vocabProgress.put(next)
  return next
}

/** 把所有词到期时间置为现在，用于「复习全部」。 */
export async function resetDueTimes(now = Date.now()): Promise<number> {
  const rows = await db.vocabProgress.toArray()
  if (rows.length === 0) return 0
  await db.vocabProgress.bulkPut(rows.map((row) => ({ ...row, dueAt: now })))
  return rows.length
}

export async function clearVocabProgress(): Promise<void> {
  await db.vocabProgress.clear()
}
