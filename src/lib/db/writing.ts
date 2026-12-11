import { writingBand, type WritingRubricScores } from '@/lib/assessment/band'
import { countWords } from '@/lib/text'
import type { AiFeedback, AiFeedbackPayload, Essay, WritingPrompt } from '@/lib/types'
import { db, type DraftRow } from './schema'

export async function getDraft(promptId: string): Promise<DraftRow | undefined> {
  return db.drafts.get(promptId)
}

/** 自动保存草稿；内容为空时删除草稿记录。 */
export async function saveDraft(promptId: string, content: string, now = Date.now()): Promise<void> {
  if (!content.trim()) {
    await db.drafts.delete(promptId)
    return
  }
  await db.drafts.put({ promptId, content, updatedAt: now })
}

export async function clearDraft(promptId: string): Promise<void> {
  await db.drafts.delete(promptId)
}

export async function countDrafts(): Promise<number> {
  return db.drafts.count()
}

export async function listDrafts(): Promise<DraftRow[]> {
  return db.drafts.toArray()
}

export interface SubmitEssayInput {
  prompt: WritingPrompt
  content: string
  durationSec: number
  rubric: WritingRubricScores
}

export async function submitEssay(input: SubmitEssayInput): Promise<Essay> {
  const { prompt, content, durationSec, rubric } = input
  const essay: Essay = {
    id: `essay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    promptId: prompt.id,
    promptTitle: prompt.title,
    task: prompt.task,
    content,
    wordCount: countWords(content),
    durationSec,
    submittedAt: Date.now(),
    rubric,
    band: writingBand(rubric),
  }

  await db.transaction('rw', [db.essays, db.drafts], async () => {
    await db.essays.put(essay)
    await db.drafts.delete(prompt.id)
  })

  return essay
}

export async function countEssays(): Promise<number> {
  return db.essays.count()
}

export async function listEssays(limit = 20): Promise<Essay[]> {
  return db.essays.orderBy('submittedAt').reverse().limit(limit).toArray()
}

export async function getEssay(id: string): Promise<Essay | undefined> {
  return db.essays.get(id)
}

/* ------------------------------------------------------------------ AI 批改 */

export async function saveEssayFeedback(
  essayId: string,
  payload: AiFeedbackPayload,
  model: string,
  usage?: AiFeedback['usage'],
): Promise<AiFeedback> {
  const feedback: AiFeedback = {
    id: `fb-${essayId}-${Date.now().toString(36)}`,
    essayId,
    source: 'ai',
    model,
    ...payload,
    usage,
    createdAt: Date.now(),
  }
  await db.feedbacks.put(feedback)
  return feedback
}

export async function getEssayFeedback(essayId: string): Promise<AiFeedback | undefined> {
  const rows = await db.feedbacks.where('essayId').equals(essayId).toArray()
  return rows.sort((a, b) => b.createdAt - a.createdAt)[0]
}
