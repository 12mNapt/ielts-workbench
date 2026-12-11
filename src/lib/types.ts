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

/* ------------------------------------------------------------------ 词汇 */

export interface VocabWord {
  id: string
  term: string
  phonetic: string
  pos: string
  meaning: string
  example: string
  exampleCn: string
  synonyms: string[]
  tags: string[]
}

export type VocabRating = 'forgot' | 'fuzzy' | 'known'

export const VOCAB_RATING_LABELS: Record<VocabRating, string> = {
  forgot: '忘记了',
  fuzzy: '有点印象',
  known: '认识',
}

export interface VocabProgress {
  wordId: string
  /** Leitner 盒子 0–5，越大越熟 */
  box: number
  dueAt: number
  lastReviewedAt: number
  reviews: number
  lapses: number
}

/* ------------------------------------------------------------------ 写作 */

export type WritingTask = 1 | 2

export type WritingCriterion = 'ta' | 'cc' | 'lr' | 'gra'

export const WRITING_CRITERIA: { key: WritingCriterion; label: string; hint: string }[] = [
  { key: 'ta', label: '任务完成度', hint: '是否回应题目所有要求，观点是否充分展开' },
  { key: 'cc', label: '连贯与衔接', hint: '段落组织是否清晰，连接词是否自然' },
  { key: 'lr', label: '词汇资源', hint: '用词是否准确多样，有无反复堆砌' },
  { key: 'gra', label: '语法多样性与准确性', hint: '句式是否多变，错误是否影响理解' },
]

export interface WritingPrompt {
  id: string
  task: WritingTask
  title: string
  prompt: string
  minWords: number
  recommendedMinutes: number
  /** 写作前的思路提示，不是标准答案 */
  tips: string[]
}

export interface Essay {
  id: string
  promptId: string
  promptTitle: string
  task: WritingTask
  content: string
  wordCount: number
  durationSec: number
  submittedAt: number
  rubric: Record<WritingCriterion, number>
  band: number
}

/* ------------------------------------------------------------------ 口语 */

export type SpeakingPart = 'part1' | 'part2' | 'part3'

export const SPEAKING_PART_LABELS: Record<SpeakingPart, string> = {
  part1: 'Part 1 · 日常问答',
  part2: 'Part 2 · 个人陈述',
  part3: 'Part 3 · 深入讨论',
}

export interface SpeakingCueCard {
  topic: string
  points: string[]
  prepSec: number
  speakSec: number
}

export interface SpeakingTopic {
  id: string
  part: SpeakingPart
  title: string
  intro: string
  questions: string[]
  cueCard?: SpeakingCueCard
}

export interface SpeakingRatings {
  fluency: number
  lexis: number
  grammar: number
  pronunciation: number
}

export const SPEAKING_CRITERIA: { key: keyof SpeakingRatings; label: string; hint: string }[] = [
  { key: 'fluency', label: '流利与连贯', hint: '停顿是否自然，能否持续展开' },
  { key: 'lexis', label: '词汇资源', hint: '是否有话题词汇与地道搭配' },
  { key: 'grammar', label: '语法多样性与准确性', hint: '时态、从句、复杂句使用' },
  { key: 'pronunciation', label: '发音', hint: '清晰度、重音与语调' },
]

export interface SpeakingSession {
  id: string
  topicId: string
  part: SpeakingPart
  title: string
  durationSec: number
  ratings: SpeakingRatings
  band: number
  note: string
  createdAt: number
  /** 作答转写文本（AI 转写或用户手录），便于回看与内容评分 */
  transcript?: string
  /** AI 内容评分（发音可能为 null，表示未做音频评估） */
  aiFeedback?: SpeakingAiFeedback
}

export interface SpeakingAiCriteria {
  fluency: number
  lexis: number
  grammar: number
  pronunciation: number | null
}

export interface SpeakingAiFeedback {
  id: string
  sessionId: string
  source: 'ai'
  model: string
  overall: number
  criteria: SpeakingAiCriteria
  summary: string
  strengths: string[]
  improvements: string[]
  suggestions: AiSuggestion[]
  /** 发音是否由音频模型评估；false 时发音分数来自自评或未评估 */
  pronunciationByAi: boolean
  /** 文本评分调用的 token 用量与估算费用 */
  usage?: AiUsage
  createdAt: number
}

export type SpeakingAiFeedbackPayload = Omit<
  SpeakingAiFeedback,
  'id' | 'sessionId' | 'source' | 'model' | 'createdAt'
>


/* ------------------------------------------------------------------ 词库 */

export interface VocabPackWord {
  term: string
  phonetic?: string
  pos?: string
  meaning: string
  example?: string
  exampleCn?: string
  synonyms?: string[]
  tags?: string[]
}

/** 可导入的词库包文件（JSON 或 CSV 解析后的统一结构） */
export interface VocabPackFile {
  app: 'ielts-workbench-vocab'
  schemaVersion?: number
  id: string
  name: string
  version?: string
  description?: string
  words: VocabPackWord[]
}

export interface VocabPackMeta {
  id: string
  name: string
  version: string
  description?: string
  importedAt: number
  source: 'builtin' | 'imported'
  count: number
}

/* ------------------------------------------------------------------ AI 批改 */

/** AI 接口协议：决定请求体与鉴权方式（OpenAI 兼容 / Anthropic Messages / Gemini generateContent）。 */
export type AiProtocol = 'openai' | 'anthropic' | 'gemini'

/** 推理强度：none=关闭；custom 时用 thinkingBudget 的 token 数。 */
export type AiReasoningEffort = 'none' | 'low' | 'medium' | 'high' | 'custom'

/** 单次调用的 token 用量与按声明单价估算的费用（USD）。 */
export interface AiUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  costUsd: number
}

/** 单价：每百万 token 的美元价格，仅用于本地估算展示。 */
export interface AiPricing {
  inputPerM: number
  outputPerM: number
}

export interface AiConfig {
  enabled: boolean
  /** 预设提供方 id（openai/anthropic/gemini/deepseek/kimi/qwen/zhipu/minimax/openrouter/custom），只用于填充默认值 */
  provider: string
  protocol: AiProtocol
  /** 完整 Base URL（含 /v1 等路径前缀；自建服务也填这里） */
  baseUrl: string
  apiKey: string
  /** 文本批改模型（写作 + 口语内容评分） */
  model: string
  /** 可选：转写模型；OpenAI 走 /audio/transcriptions，Gemini 走内联音频；留空则手填文本 */
  transcribeModel: string
  /** 可选：支持音频输入的模型；OpenAI 走 input_audio，Gemini 走 inline_data；留空则发音不做 AI 评估 */
  audioModel: string
  /** 推理强度：OpenAI/DeepSeek 用 reasoning_effort，Anthropic/Gemini 用思考预算 */
  reasoning: AiReasoningEffort
  /** 推理预算（token）：custom 时生效，也会作为 low/medium/high 的参考值 */
  thinkingBudget: number
  /** 用于本地估算费用的单价；0 表示未知，只显示 token 用量 */
  pricing: AiPricing
}

/** 保存的一套 AI 配置（多套配置切换用）。 */
export interface AiProfile {
  id: string
  name: string
  config: AiConfig
  updatedAt: number
}

export type AiSuggestionType = 'grammar' | 'lexis' | 'coherence' | 'task'

export interface AiSuggestion {
  quote: string
  issue: string
  suggestion: string
  type: AiSuggestionType
}

export interface AiCriteriaScores {
  task: number
  coherence: number
  lexis: number
  grammar: number
}

export interface AiFeedback {
  id: string
  essayId: string
  source: 'ai'
  model: string
  overall: number
  criteria: AiCriteriaScores
  summary: string
  strengths: string[]
  improvements: string[]
  suggestions: AiSuggestion[]
  /** 本次调用的 token 用量与估算费用（旧数据可能没有） */
  usage?: AiUsage
  createdAt: number
}

export type AiFeedbackPayload = Pick<
  AiFeedback,
  'overall' | 'criteria' | 'summary' | 'strengths' | 'improvements' | 'suggestions'
>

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
