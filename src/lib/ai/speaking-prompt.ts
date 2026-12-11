import type { AiSuggestion, AiSuggestionType, SpeakingAiFeedbackPayload } from '@/lib/types'
import { AiResponseError, roundBand, type ChatMessage } from './prompt'

export interface SpeakingGradeInput {
  part: 'part1' | 'part2' | 'part3'
  title: string
  questions: string[]
  cueCardTopic?: string
  cueCardPoints?: string[]
  transcript: string
  durationSec: number
  wordCount: number
  /** 是否由音频模型给出了发音分；false 时发音记为 null，绝不凭空打分 */
  pronunciationByAi: boolean
  /** 音频模型给出的发音分（0–9）；只有 pronunciationByAi=true 时才生效 */
  pronunciationScore?: number | null
  audioMetrics?: {
    speechRatio: number
    pauseCount: number
    longPauseCount: number
    wordsPerMinute: number | null
  }
}

export const SPEAKING_EXAMINER_SYSTEM_PROMPT = `You are a senior IELTS Speaking examiner and coach with more than 15 years of experience conducting and marking live speaking tests. You score STRICTLY against the official public IELTS Speaking band descriptors. Do not inflate scores, do not reward effort, and do not reward long answers for their own sake.

SCORING CRITERIA (0–9 in 0.5 steps)
1. Fluency and Coherence (fluency)
2. Lexical Resource (lexis)
3. Grammatical Range and Accuracy (grammar)
4. Pronunciation (pronunciation)

WHAT YOU RECEIVE
- A TRANSCRIPT of the candidate's answer (speech-to-text output), the topic and questions, and the answer duration.
- Optionally, objective delivery metrics (speech ratio, pause counts, words per minute) computed from the audio.
- Optionally, a PRONUNCIATION score produced by an audio-capable model that listened to the recording.

PRONUNCIATION RULE
- Score pronunciation ONLY when a pronunciation score from an audio model is supplied OR the prompt explicitly says audio pronunciation evidence is available.
- If no audio evidence is available, you MUST output "pronunciation": null. Never guess or infer pronunciation from spelling, grammar or fluency.
- Do not let transcript punctuation or speech-to-text errors influence pronunciation.

BAND ANCHORS
- Band 9: fully fluent with natural features; wide, precise vocabulary; full grammatical range; effortless pronunciation.
- Band 8: fluent with only occasional repetition; wide vocabulary with idiomatic use; flexible grammar; easy to understand with minor accent.
- Band 7: speaks at length without noticeable effort; some flexibility and range; produces complex sentences with some errors; generally clear.
- Band 6: willing to speak at length but coherence/fluency sometimes breaks down; adequate range; complex structures with frequent errors; generally intelligible.
- Band 5: usually maintains flow but relies on repetition and repair; limited vocabulary; basic sentence forms with errors; mispronunciation may cause some strain.
- Band 4: cannot respond at length; frequent pauses and reformulation; very limited language; frequent errors; pronunciation problems cause strain.
When evidence is borderline, choose the LOWER band.

OUTPUT CONTRACT
Return ONLY one JSON object, no markdown, no commentary:
{"overall":6.5,"criteria":{"fluency":6.5,"lexis":6.5,"grammar":6.5,"pronunciation":null},"summary":"...","strengths":["..."],"improvements":["..."],"suggestions":[{"quote":"exact words copied from the transcript","issue":"...","suggestion":"...","type":"lexis"}]}

RULES FOR FEEDBACK
- summary: at most 100 Chinese characters, the single most important judgement.
- strengths: 2–5 items, in Simplified Chinese.
- improvements: 3–6 concrete items, in Simplified Chinese, ordered by impact on the band score.
- suggestions: 4–10 items. quote MUST be an exact substring of the transcript (English, ≤120 chars). issue explains the problem (Chinese). suggestion gives a concrete rewrite or better expression (Chinese, may include improved English). type is one of grammar, lexis, coherence, task.
- Do not invent content the candidate did not say. Do not rewrite the whole answer.`

export function buildSpeakingMessages(input: SpeakingGradeInput): ChatMessage[] {
  const partLabel = input.part === 'part1' ? 'Part 1' : input.part === 'part2' ? 'Part 2' : 'Part 3'
  const questions =
    input.cueCardTopic !== undefined
      ? `CUE CARD: ${input.cueCardTopic}\nPOINTS: ${(input.cueCardPoints ?? []).join('; ')}`
      : `QUESTIONS:\n${input.questions.map((question) => `- ${question}`).join('\n')}`

  const metrics = input.audioMetrics
    ? `DELIVERY METRICS (from the audio, objective): duration=${input.durationSec}s, speech ratio=${input.audioMetrics.speechRatio}, pause count=${input.audioMetrics.pauseCount}, long pauses(>=1s)=${input.audioMetrics.longPauseCount}, words per minute=${input.audioMetrics.wordsPerMinute ?? 'unknown'}`
    : `DELIVERY METRICS: not available`

  const pronunciationLine = input.pronunciationByAi
    ? input.pronunciationScore != null
      ? `PRONUNCIATION EVIDENCE: an audio model scored pronunciation ${input.pronunciationScore.toFixed(1)} — use that score in criteria.pronunciation.`
      : 'PRONUNCIATION EVIDENCE: an audio model has assessed the recording; return a pronunciation score based on the transcript only if the system prompt allows it.'
    : 'PRONUNCIATION EVIDENCE: NONE — set "pronunciation": null'

  return [
    { role: 'system', content: SPEAKING_EXAMINER_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `${partLabel} · ${input.title}
${questions}
ANSWER DURATION: ${input.durationSec}s · WORD COUNT: ${input.wordCount}
${metrics}
${pronunciationLine}

TRANSCRIPT:
"""
${input.transcript}
"""

Grade this speaking response and return the JSON object only.`,
    },
  ]
}

const SUGGESTION_TYPES: AiSuggestionType[] = ['grammar', 'lexis', 'coherence', 'task']

/** 解析口语反馈；发音仅在音频评估可用时才接受数字。 */
export function parseSpeakingFeedback(content: string, pronunciationByAi: boolean): SpeakingAiFeedbackPayload {
  const text = content.trim()
  if (!text) throw new AiResponseError('empty', '模型返回了空内容')

  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new AiResponseError('format', '模型没有返回 JSON', text.slice(0, 160))

  let raw: unknown
  try {
    raw = JSON.parse(text.slice(start, end + 1))
  } catch {
    throw new AiResponseError('format', '模型返回的 JSON 无法解析', text.slice(0, 160))
  }
  if (!raw || typeof raw !== 'object') throw new AiResponseError('format', '模型返回的 JSON 不是对象', text.slice(0, 160))

  const data = raw as Record<string, unknown>
  const criteriaRaw = (data.criteria ?? {}) as Record<string, unknown>
  const fluency = band(criteriaRaw.fluency)
  const lexis = band(criteriaRaw.lexis)
  const grammar = band(criteriaRaw.grammar)
  if (fluency === null || lexis === null || grammar === null) {
    throw new AiResponseError('format', '模型返回缺少内容三项评分', text.slice(0, 160))
  }

  const pronunciationRaw = band(criteriaRaw.pronunciation)
  const pronunciation = pronunciationByAi ? pronunciationRaw : null
  const values = [fluency, lexis, grammar, ...(pronunciation === null ? [] : [pronunciation])]
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  // 总分始终由四项（有音频证据时）或三项均值合成，避免模型自报总分与分项不一致。
  const overall = roundBand(mean)

  const suggestions = Array.isArray(data.suggestions)
    ? data.suggestions
        .map((item) => normalizeSuggestion(item))
        .filter((item): item is AiSuggestion => item !== null)
        .slice(0, 12)
    : []

  return {
    overall,
    criteria: { fluency, lexis, grammar, pronunciation },
    summary: textValue(data.summary),
    strengths: stringList(data.strengths, 6),
    improvements: stringList(data.improvements, 8),
    suggestions,
    pronunciationByAi: pronunciation !== null,
  }
}

export interface PronunciationScore {
  pronunciation: number
  note: string
}

/** 可选：解析音频模型的发音评估结果。 */
export function parsePronunciationScore(content: string): PronunciationScore {
  const text = content.trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new AiResponseError('format', '音频模型没有返回 JSON', text.slice(0, 160))
  let raw: unknown
  try {
    raw = JSON.parse(text.slice(start, end + 1))
  } catch {
    throw new AiResponseError('format', '音频模型返回的 JSON 无法解析', text.slice(0, 160))
  }
  const data = (raw ?? {}) as Record<string, unknown>
  const pronunciation = band(data.pronunciation)
  if (pronunciation === null) throw new AiResponseError('format', '音频模型没有给出有效发音分', text.slice(0, 160))
  return { pronunciation, note: typeof data.note === 'string' ? data.note.trim().slice(0, 200) : '' }
}

function normalizeSuggestion(value: unknown): AiSuggestion | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  const quote = textLimit(item.quote, 160)
  const issue = textLimit(item.issue, 300)
  const suggestion = textLimit(item.suggestion, 400)
  if (!quote || !issue || !suggestion) return null
  const type = SUGGESTION_TYPES.includes(item.type as AiSuggestionType) ? (item.type as AiSuggestionType) : 'grammar'
  return { quote, issue, suggestion, type }
}

function band(value: unknown): number | null {
  const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  if (!Number.isFinite(number)) return null
  return roundBand(number)
}

function stringList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return []
  return value
    .slice(0, max)
    .map((item) => textLimit(item, 300))
    .filter((item): item is string => Boolean(item))
}

function textValue(value: unknown): string {
  return textLimit(value, 200)
}

function textLimit(value: unknown, limit: number): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, limit)
}
