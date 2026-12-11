import type { VocabRating } from '@/lib/types'

/**
 * 词汇复习的间隔重复（简化 SM-2）。
 * box 0–5 对应复习间隔；答对升档，模糊升一档，忘记回到 0 档并在 4 小时后重来。
 */
export const VOCAB_INTERVALS_HOURS = [4, 12, 24, 72, 168, 360]
export const MAX_BOX = VOCAB_INTERVALS_HOURS.length - 1

export interface VocabSchedule {
  box: number
  dueAt: number
  lapses: number
}

export function scheduleVocab(
  box: number,
  rating: VocabRating,
  lapses: number,
  now: number,
): VocabSchedule {
  const current = Math.max(0, Math.min(MAX_BOX, Math.floor(box) || 0))
  const nextBox =
    rating === 'forgot'
      ? 0
      : rating === 'fuzzy'
        ? Math.min(MAX_BOX, current + 1)
        : Math.min(MAX_BOX, current + 2)

  return {
    box: nextBox,
    dueAt: now + VOCAB_INTERVALS_HOURS[nextBox] * 3_600_000,
    lapses: rating === 'forgot' ? lapses + 1 : lapses,
  }
}
