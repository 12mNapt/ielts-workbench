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
  /** 导入题库包时写入手源包 id；内置题库为 undefined */
  packId?: string
  passage: PassageParagraph[]
}

export interface TranscriptLine {
  speaker?: string
  text: string
}

export interface ListeningAudio {
  /**
   * 音频来源：
   * - 'tts:' 开头 → 用浏览器 SpeechSynthesis 逐句朗读 transcript（零素材、可离线）
   * - 其他 → 视为音频 URL / 相对路径
   */
  src: string
  transcript: TranscriptLine[]
}

export interface ListeningTest {
  id: string
  subject: 'listening'
  title: string
  subtitle?: string
  difficulty: 1 | 2 | 3 | 4 | 5
  durationSec: number
  tags: string[]
  source: 'builtin' | 'imported'
  packId?: string
  audio: ListeningAudio
}

export type PracticeTest = ReadingTest | ListeningTest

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
  /**
   * 定位依据：
   * - 阅读：paragraphIndex 为段落下标
   * - 听力：paragraphIndex 为 transcript 句序，timeSec 可用于真实音频
   */
  evidence?: { paragraphIndex: number; quote: string; timeSec?: number }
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
  /** v0.2 起写入；早期记录可能缺失，展示时按 testId 反查 */
  subject?: Subject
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
  source?: 'builtin' | 'imported'
  description?: string
  license?: string
}

export interface SettingsRow {
  key: string
  value: unknown
}

/* ------------------------------------------------------------------ 题库包 */

/** 可导入的题库包文件（单文件 JSON） */
export interface PackFile {
  app: 'ielts-workbench-pack'
  schemaVersion?: number
  id: string
  name: string
  version: string
  description?: string
  license?: string
  tests: PackTestItem[]
}

export interface PackTestItem {
  test: ReadingTest | ListeningTest
  questions: Question[]
}
