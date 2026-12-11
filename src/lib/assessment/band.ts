/** 把若干 0–9 的分数合成一个 0.5 粒度的 band。 */
export function meanToHalf(values: number[]): number {
  if (values.length === 0) return 0
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  const clamped = Math.max(0, Math.min(9, mean))
  return Math.round(clamped * 2) / 2
}

export interface WritingRubricScores {
  ta: number
  cc: number
  lr: number
  gra: number
}

export interface SpeakingRatingScores {
  fluency: number
  lexis: number
  grammar: number
  pronunciation: number
}

export function writingBand(scores: WritingRubricScores): number {
  return meanToHalf([scores.ta, scores.cc, scores.lr, scores.gra])
}

export function speakingBand(scores: SpeakingRatingScores): number {
  return meanToHalf([scores.fluency, scores.lexis, scores.grammar, scores.pronunciation])
}

/** 供 UI 生成 0–9 的整数刻度。 */
export const BAND_STEPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const
