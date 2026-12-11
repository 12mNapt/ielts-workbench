import type { AiFeedbackPayload, AiSuggestion, AiSuggestionType } from '@/lib/types'

export class AiResponseError extends Error {
  readonly kind: 'format' | 'empty'
  readonly snippet?: string

  constructor(kind: 'format' | 'empty', message: string, snippet?: string) {
    super(message)
    this.name = 'AiResponseError'
    this.kind = kind
    this.snippet = snippet
  }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface GradeInput {
  task: 1 | 2
  promptTitle: string
  promptText: string
  essay: string
  wordCount: number
  minWords: number
}

export const EXAMINER_SYSTEM_PROMPT = `You are a senior IELTS examiner and writing coach with more than 15 years of experience marking Academic and General Training essays. You score STRICTLY against the official public IELTS Writing band descriptors. Do not inflate scores, do not award effort, and do not reward length alone.

TASK REQUIREMENTS
- Task 1 (Academic): summarise the main features, select and report key figures, make comparisons; at least 150 words.
- Task 2: address every part of the question, present and develop a clear position, support ideas with relevant examples; at least 250 words.
- Penalise under-length answers, off-topic answers and memorised or template-like language.

SCORING CRITERIA (score each independently, 0–9 in 0.5 steps)
1. Task Achievement / Task Response (task)
2. Coherence and Cohesion (coherence)
3. Lexical Resource (lexis)
4. Grammatical Range and Accuracy (grammar)

BAND ANCHORS
- Band 9: fully satisfies the task; ideas fully developed; cohesion natural; wide, precise vocabulary; virtually error-free.
- Band 8: well developed, clear overview/position; fluent organisation; wide range with occasional slips; occasional minor errors.
- Band 7: addresses all parts; clear position; logical progression; some flexibility and range; a few errors that rarely impede.
- Band 6: addresses the task but some parts underdeveloped; adequate organisation; limited range; noticeable errors that sometimes impede.
- Band 5: partially addresses the task; limited organisation; frequent vocabulary and grammar errors that cause difficulty.
- Band 4: barely addresses the task; lacks organisation; very limited range; frequent errors make meaning hard to follow.
When evidence is borderline, choose the LOWER band. The overall band is the arithmetic mean of the four criteria, rounded to the nearest 0.5.

OUTPUT CONTRACT
Return ONLY one JSON object, no markdown, no commentary:
{"overall":6.0,"criteria":{"task":6.0,"coherence":6.0,"lexis":6.0,"grammar":6.0},"summary":"...","strengths":["..."],"improvements":["..."],"suggestions":[{"quote":"exact text copied from the essay","issue":"...","suggestion":"...","type":"grammar"}]}

RULES FOR FEEDBACK
- summary: at most 100 Chinese characters, the single most important judgement.
- strengths: 2–5 items, in Simplified Chinese.
- improvements: 3–6 concrete items, in Simplified Chinese, ordered by impact on the band score.
- suggestions: 5–10 items. quote MUST be an exact substring copied from the essay (English, ≤120 chars). issue explains the problem (Chinese). suggestion gives a concrete rewrite or fix (Chinese, may include the improved English phrase). type is one of grammar, lexis, coherence, task.
- Do not rewrite the whole essay; do not invent content not present in the essay.`

export function buildGradeMessages(input: GradeInput): ChatMessage[] {
  const taskLabel = input.task === 1 ? 'Task 1 (Academic)' : 'Task 2'
  return [
    { role: 'system', content: EXAMINER_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `TASK TYPE: ${taskLabel}
TITLE: ${input.promptTitle}
QUESTION: ${input.promptText}
WORD COUNT: ${input.wordCount} (minimum ${input.minWords})
${input.wordCount < input.minWords ? 'WARNING: the essay is UNDER the minimum length; apply the official penalty.\n' : ''}
ESSAY:
"""
${input.essay}
"""

Grade this essay and return the JSON object only.`,
    },
  ]
}

const SUGGESTION_TYPES: AiSuggestionType[] = ['grammar', 'lexis', 'coherence', 'task']

/** 解析并净化模型返回；结构不合法时抛错，由调用方回落到自评。 */
export function parseAiFeedback(content: string): AiFeedbackPayload {
  const text = content.trim()
  if (!text) throw new AiResponseError('empty', '模型返回了空内容')

  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) {
    throw new AiResponseError('format', '模型没有返回 JSON', text.slice(0, 160))
  }

  let raw: unknown
  try {
    raw = JSON.parse(text.slice(start, end + 1))
  } catch {
    throw new AiResponseError('format', '模型返回的 JSON 无法解析', text.slice(0, 160))
  }

  if (!raw || typeof raw !== 'object') {
    throw new AiResponseError('format', '模型返回的 JSON 不是对象', text.slice(0, 160))
  }

  const data = raw as Record<string, unknown>
  const criteriaRaw = (data.criteria ?? {}) as Record<string, unknown>
  const criteria = {
    task: band(criteriaRaw.task),
    coherence: band(criteriaRaw.coherence),
    lexis: band(criteriaRaw.lexis),
    grammar: band(criteriaRaw.grammar),
  }

  if (Object.values(criteria).some((value) => value === null)) {
    throw new AiResponseError('format', '模型返回缺少四项评分', text.slice(0, 160))
  }

  const scores = criteria as { task: number; coherence: number; lexis: number; grammar: number }
  const mean = (scores.task + scores.coherence + scores.lexis + scores.grammar) / 4
  const overall = band(data.overall) ?? roundBand(mean)

  const suggestions = Array.isArray(data.suggestions)
    ? data.suggestions
        .map((item) => normalizeSuggestion(item))
        .filter((item): item is AiSuggestion => item !== null)
        .slice(0, 12)
    : []

  return {
    overall,
    criteria: scores,
    summary: text60(data.summary),
    strengths: stringList(data.strengths, 6),
    improvements: stringList(data.improvements, 8),
    suggestions,
  }
}

export function roundBand(value: number): number {
  return Math.max(0, Math.min(9, Math.round(value * 2) / 2))
}

function band(value: unknown): number | null {
  const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  if (!Number.isFinite(number)) return null
  return roundBand(number)
}

function normalizeSuggestion(value: unknown): AiSuggestion | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  const quote = text(item.quote, 160)
  const issue = text(item.issue, 300)
  const suggestion = text(item.suggestion, 400)
  if (!quote || !issue || !suggestion) return null
  const type = SUGGESTION_TYPES.includes(item.type as AiSuggestionType) ? (item.type as AiSuggestionType) : 'grammar'
  return { quote, issue, suggestion, type }
}

function stringList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return []
  return value
    .slice(0, max)
    .map((item) => text(item, 300))
    .filter((item): item is string => Boolean(item))
}

function text60(value: unknown): string {
  return text(value, 200)
}

function text(value: unknown, limit: number): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, limit)
}
