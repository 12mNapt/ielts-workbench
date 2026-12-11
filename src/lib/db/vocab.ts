import { VOCABULARY } from '@/content/vocabulary'
import { MAX_BOX, scheduleVocab } from '@/lib/vocab/srs'
import type {
  VocabPackFile,
  VocabPackMeta,
  VocabPackWord,
  VocabProgress,
  VocabRating,
  VocabWord,
} from '@/lib/types'
import { db, type VocabWordRow } from './schema'

export interface VocabRow {
  word: VocabWord
  progress?: VocabProgress
  /** 导入词库的包 id；内置词为 undefined */
  packId?: string
}

export interface VocabStats {
  total: number
  custom: number
  due: number
  newCount: number
  mastered: number
  reviews: number
}

export const BUILTIN_VOCAB_COUNT = VOCABULARY.length

/** 词库 = 内置词 + 导入词；进度来自 IndexedDB。 */
export async function listAllWords(): Promise<VocabWordRow[]> {
  const custom = await db.vocabWords.toArray()
  return [...VOCABULARY.map((word) => ({ ...word, packId: 'builtin' })), ...custom]
}

export async function listVocab(): Promise<VocabRow[]> {
  const [words, progress] = await Promise.all([listAllWords(), db.vocabProgress.toArray()])
  const byWord = new Map(progress.map((row) => [row.wordId, row]))
  return words.map(({ packId, ...word }) => ({
    word,
    progress: byWord.get(word.id),
    packId: packId === 'builtin' ? undefined : packId,
  }))
}

export async function getVocabStats(now = Date.now()): Promise<VocabStats> {
  const [words, progress] = await Promise.all([listAllWords(), db.vocabProgress.toArray()])
  const ids = new Set(words.map((word) => word.id))
  const custom = words.filter((word) => word.packId !== 'builtin').length
  return {
    total: words.length,
    custom,
    due: progress.filter((row) => ids.has(row.wordId) && row.dueAt <= now).length,
    newCount: words.filter((word) => !progress.some((row) => row.wordId === word.id)).length,
    mastered: progress.filter((row) => ids.has(row.wordId) && row.box >= MAX_BOX - 1).length,
    reviews: progress.filter((row) => ids.has(row.wordId)).reduce((sum, row) => sum + row.reviews, 0),
  }
}

/**
 * 复习队列：到期的词优先，其后是新词（无进度），再按原有顺序补齐。
 * 这样第一次打开词汇模块也能直接开始，而不是空队列。
 */
export async function getDueWords(limit = 10, now = Date.now()): Promise<VocabRow[]> {
  const [words, progress] = await Promise.all([listAllWords(), db.vocabProgress.toArray()])
  const byWord = new Map(progress.map((row) => [row.wordId, row]))
  const due = words.filter((word) => {
    const row = byWord.get(word.id)
    return row !== undefined && row.dueAt <= now
  })
  const fresh = words.filter((word) => !byWord.has(word.id))
  const seen = new Set([...due, ...fresh].map((word) => word.id))
  const rest = words.filter((word) => !seen.has(word.id))

  return [...due, ...fresh, ...rest].slice(0, limit).map((row) => ({
    word: stripPack(row),
    progress: byWord.get(row.id),
    packId: row.packId === 'builtin' ? undefined : row.packId,
  }))
}

/** 记录一次复习评分，更新间隔。 */
export async function reviewVocab(
  wordId: string,
  rating: VocabRating,
  now = Date.now(),
): Promise<VocabProgress> {
  const word = await findWord(wordId)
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

/* ------------------------------------------------------------------ 自定义词库 */

export async function listVocabPacks(): Promise<VocabPackMeta[]> {
  return db.vocabPacks.orderBy('importedAt').reverse().toArray()
}

export interface ImportVocabResult {
  pack: VocabPackMeta
  replaced: boolean
  count: number
}

export async function importVocabPack(file: VocabPackFile): Promise<ImportVocabResult> {
  const packId = file.id
  const pack: VocabPackMeta = {
    id: packId,
    name: file.name,
    version: file.version ?? '1.0.0',
    description: file.description,
    importedAt: Date.now(),
    source: 'imported',
    count: file.words.length,
  }

  const rows: VocabWordRow[] = file.words.map((word) => ({
    ...normalizeWord(word),
    id: wordId(packId, word.term),
    packId,
  }))

  const replaced = (await db.vocabPacks.get(packId)) !== undefined

  await db.transaction('rw', [db.vocabPacks, db.vocabWords], async () => {
    const old = await db.vocabWords.where('packId').equals(packId).toArray()
    if (old.length > 0) await db.vocabWords.bulkDelete(old.map((row) => row.id))
    await db.vocabPacks.put(pack)
    await db.vocabWords.bulkPut(rows)
  })

  return { pack, replaced, count: rows.length }
}

/** 删除导入词库，连同它名下词条的复习进度。内置词不受影响。 */
export async function deleteVocabPack(packId: string): Promise<number> {
  const words = await db.vocabWords.where('packId').equals(packId).toArray()
  await db.transaction('rw', [db.vocabPacks, db.vocabWords, db.vocabProgress], async () => {
    if (words.length > 0) {
      const ids = words.map((row) => row.id)
      await db.vocabWords.bulkDelete(ids)
      await db.vocabProgress.bulkDelete(ids)
    }
    await db.vocabPacks.delete(packId)
  })
  return words.length
}

export async function exportVocabPack(packId: string): Promise<VocabPackFile> {
  const pack = await db.vocabPacks.get(packId)
  if (!pack) throw new Error('词库包不存在')
  const words = await db.vocabWords.where('packId').equals(packId).toArray()
  return {
    app: 'ielts-workbench-vocab',
    schemaVersion: 1,
    id: pack.id,
    name: pack.name,
    version: pack.version,
    description: pack.description,
    words: words.map(({ packId: _packId, id: _id, ...word }) => word),
  }
}

/* ------------------------------------------------------------------ 工具 */

function wordId(packId: string, term: string): string {
  const slug = term
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `w-${packId}-${slug || Math.random().toString(36).slice(2, 8)}`
}

function normalizeWord(word: VocabPackWord): Omit<VocabWord, 'id'> {
  return {
    term: word.term,
    meaning: word.meaning,
    phonetic: word.phonetic ?? '',
    pos: word.pos ?? '',
    example: word.example ?? '',
    exampleCn: word.exampleCn ?? '',
    synonyms: word.synonyms ?? [],
    tags: word.tags ?? [],
  }
}

function stripPack(row: VocabWordRow): VocabWord {
  const { packId: _packId, ...word } = row
  return word
}

async function findWord(wordId: string): Promise<VocabWord | undefined> {
  const builtin = VOCABULARY.find((word) => word.id === wordId)
  if (builtin) return builtin
  const row = await db.vocabWords.get(wordId)
  return row ? stripPack(row) : undefined
}
