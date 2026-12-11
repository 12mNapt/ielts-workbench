export type Subject = 'reading' | 'listening'

export type QuestionType = 'tfng' | 'mcq' | 'matching' | 'heading' | 'gapfill'

export type ErrorReason = 'vocab' | 'locate' | 'paraphrase' | 'time' | 'careless'

export const ERROR_REASON_LABELS: Record<ErrorReason, string> = {
  vocab: '词汇不认识',
  locate: '定位不到',
  paraphrase: '同义替换没认出来',
  time: '时间不够',
  careless: '粗心 / 审题',
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  tfng: '判断题',
  mcq: '单选题',
  matching: '匹配题',
  heading: '标题匹配',
  gapfill: '填空题',
}

export interface PassageParagraph {
  index: number
  text: string
}

export interface ReadingTest {
  id: string
  subject: 'reading'
  title: string
  subtitle?: string
  difficulty: 1 | 2 | 3 | 4 | 5
  durationSec: number
  tags: string[]
  source: 'builtin' | 'imported'
  passage: PassageParagraph[]
}

export interface Question {
  id: string
  testId: string
  order: number
  type: QuestionType
  prompt: string
  options?: { key: string; text: string }[]
  answer: string
  acceptable?: string[]
  explanation: string
  evidence?: { paragraphIndex: number; quote: string }
}

export interface AttemptAnswer {
  questionId: string
  value: string
  correct: boolean
  timeSpentMs: number
  errorReason?: ErrorReason
}

export interface Attempt {
  id: string
  testId: string
  mode: 'practice' | 'mock'
  startedAt: number
  submittedAt: number
  durationSec: number
  rawScore: number
  total: number
  band: number
  answers: AttemptAnswer[]
}

export interface ErrorItem {
  id: string
  subject: Subject
  questionId: string
  attemptId: string
  testId: string
  value: string
  answer: string
  errorReason?: ErrorReason
  note: string
  reviewCount: number
  mastered: boolean
  createdAt: number
}

export interface ContentPack {
  id: string
  name: string
  version: string
  installedAt: number
}

export interface SettingsRow {
  key: string
  value: unknown
}
