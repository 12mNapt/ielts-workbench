import type { AiConfig, AiFeedbackPayload, SpeakingAiFeedbackPayload } from '@/lib/types'
import { AiResponseError, buildGradeMessages, parseAiFeedback, roundBand, type GradeInput } from './prompt'
import {
  buildSpeakingMessages,
  parsePronunciationScore,
  parseSpeakingFeedback,
  type PronunciationScore,
  type SpeakingGradeInput,
} from './speaking-prompt'
import { decodeAudioBlob, encodeWav, toBase64 } from '@/lib/audio/wav'

export type AiErrorKind = 'config' | 'auth' | 'rate' | 'network' | 'server' | 'format' | 'timeout'

export class AiRequestError extends Error {
  readonly kind: AiErrorKind
  readonly detail?: string

  constructor(kind: AiErrorKind, message: string, detail?: string) {
    super(message)
    this.name = 'AiRequestError'
    this.kind = kind
    this.detail = detail
  }
}

const TIMEOUT_MS = 90_000
const TRANSCRIBE_TIMEOUT_MS = 120_000

export interface AiFeedbackResult {
  payload: AiFeedbackPayload
  model: string
}

export interface SpeakingFeedbackResult {
  payload: SpeakingAiFeedbackPayload
  model: string
}

export interface TranscriptionResult {
  text: string
  durationSec?: number
  model: string
}

type TextPart = { type: 'text'; text: string }
type AudioPart = { type: 'input_audio'; input_audio: { data: string; format: string } }
type ChatPart = TextPart | AudioPart
type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string | ChatPart[] }

interface ChatOptions {
  /** 覆盖 config.model（转写/发音这类可选项各有自己的模型名） */
  model?: string
  maxTokens?: number
  temperature?: number
  /** 请求 JSON 输出：OpenAI 用 response_format，Gemini 用 responseMimeType，Anthropic 无对应参数。 */
  json?: boolean
}

/**
 * 调用文本模型批改作文。
 * 统一走 chat()，按 config.protocol 适配 OpenAI / Anthropic / Gemini 三种请求格式。
 * 兼容失败：部分服务不支持 JSON 模式，解析失败时会去掉该参数重试一次。
 */
export async function requestAiFeedback(config: AiConfig, input: GradeInput): Promise<AiFeedbackResult> {
  assertReady(config, { requireEnabled: true })
  const messages = buildGradeMessages(input) as ChatMessage[]

  try {
    const content = await chat(config, messages, { temperature: 0.2, maxTokens: 2048, json: true })
    return { payload: parseAiFeedback(content), model: config.model }
  } catch (error) {
    if (error instanceof AiResponseError && error.kind === 'format') {
      const content = await chat(config, messages, { temperature: 0.2, maxTokens: 2048, json: false })
      return { payload: parseAiFeedback(content), model: config.model }
    }
    throw error
  }
}

/**
 * 口语内容评分：把转写文本、题目与交付指标交给文本模型；
 * 发音分只在音频模型给过时才参与计算（否则为 null）。
 */
export async function requestSpeakingFeedback(
  config: AiConfig,
  input: SpeakingGradeInput,
): Promise<SpeakingFeedbackResult> {
  assertReady(config, { requireEnabled: true })
  const messages = buildSpeakingMessages(input) as ChatMessage[]

  try {
    const content = await chat(config, messages, { temperature: 0.2, maxTokens: 2048, json: true })
    return {
      payload: applyPronunciation(parseSpeakingFeedback(content, input.pronunciationByAi), input.pronunciationScore),
      model: config.model,
    }
  } catch (error) {
    if (error instanceof AiResponseError && error.kind === 'format') {
      const content = await chat(config, messages, { temperature: 0.2, maxTokens: 2048, json: false })
      return {
        payload: applyPronunciation(parseSpeakingFeedback(content, input.pronunciationByAi), input.pronunciationScore),
        model: config.model,
      }
    }
    throw error
  }
}

/** 音频模型给出的发音分优先于文本模型的推断。 */
function applyPronunciation(
  payload: SpeakingAiFeedbackPayload,
  score: number | null | undefined,
): SpeakingAiFeedbackPayload {
  if (score == null) return payload
  const pronunciation = roundBand(score)
  const overall = roundBand(
    (payload.criteria.fluency + payload.criteria.lexis + payload.criteria.grammar + pronunciation) / 4,
  )
  return {
    ...payload,
    overall,
    criteria: { ...payload.criteria, pronunciation },
    pronunciationByAi: true,
  }
}

/**
 * 录音转写：
 * - OpenAI 兼容协议：POST /audio/transcriptions（whisper 等）；
 * - Gemini 协议：把录音转成 WAV 后作为 inline_data 交给模型转写；
 * - Anthropic 协议：不支持音频输入，抛 config 错误，调用方回落到「手动输入作答文本」。
 */
export async function transcribeAudio(config: AiConfig, blob: Blob): Promise<TranscriptionResult> {
  assertReady(config, { requireEnabled: true })
  if (!config.transcribeModel) {
    throw new AiRequestError('config', '尚未配置转写模型：设置 → AI 批改 → 转写模型（如 whisper-1 / gemini-2.5-flash）')
  }

  if (config.protocol === 'anthropic') {
    throw new AiRequestError('config', 'Anthropic 协议不支持音频转写，请在口语页手动输入作答文本')
  }

  if (config.protocol === 'gemini') {
    const base64 = await blobToWavBase64(blob)
    const content = await chat(
      config,
      [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Transcribe the English speech in this audio verbatim. Return ONLY the transcript text, no commentary.' },
            { type: 'input_audio', input_audio: { data: base64, format: 'wav' } },
          ],
        },
      ],
      { temperature: 0, maxTokens: 1024, model: config.transcribeModel },
    )
    const text = content.trim()
    if (!text) throw new AiRequestError('format', '转写结果为空，可能没有检测到语音')
    return { text, model: config.transcribeModel }
  }

  const form = new FormData()
  form.append('file', blob, filenameFor(blob))
  form.append('model', config.transcribeModel)
  form.append('language', 'en')
  form.append('response_format', 'verbose_json')

  const data = await postForm(config, 'audio/transcriptions', form, TRANSCRIBE_TIMEOUT_MS)
  const record = (data ?? {}) as Record<string, unknown>
  const text = typeof record.text === 'string' ? record.text.trim() : ''
  if (!text) throw new AiRequestError('format', '转写结果为空，可能没有检测到语音')

  const duration = typeof record.duration === 'number' ? record.duration : undefined
  return { text, durationSec: duration, model: config.transcribeModel }
}

/**
 * 可选：把音频交给支持音频输入的模型评发音。
 * OpenAI 用 input_audio，Gemini 用 inline_data；Anthropic 不支持，调用方会降级为「发音未评估」。
 */
export async function requestPronunciationFeedback(
  config: AiConfig,
  wavBase64: string,
  transcript: string,
): Promise<PronunciationScore & { model: string }> {
  assertReady(config, { requireEnabled: true })
  if (!config.audioModel) {
    throw new AiRequestError('config', '尚未配置音频评估模型（设置 → AI → 音频评估模型）')
  }
  if (config.protocol === 'anthropic') {
    throw new AiRequestError('config', 'Anthropic 协议不支持音频评分，发音将保持未评估')
  }

  const system =
    'You are an experienced IELTS Speaking examiner assessing PRONUNCIATION ONLY (0–9, 0.5 steps): clarity, stress, intonation, connected speech and intelligibility. Judge only what you hear. Return ONLY one JSON object: {"pronunciation":6.5,"note":"..."} — note is one short Chinese sentence.'

  const userContent: ChatPart[] = [
    {
      type: 'text',
      text: `Assess the pronunciation of this candidate answer. Reference transcript (for context only, do NOT score grammar or vocabulary): """${transcript.slice(0, 1200)}"""`,
    },
    { type: 'input_audio', input_audio: { data: wavBase64, format: 'wav' } },
  ]

  const content = await chat(
    config,
    [
      { role: 'system', content: system },
      { role: 'user', content: userContent },
    ],
    { temperature: 0, maxTokens: 200, json: true, model: config.audioModel },
  )
  return { ...parsePronunciationScore(content), model: config.audioModel }
}

/** 设置页「测试连接」：用表单里的未保存配置发一条极短请求，成功返回回显文本。 */
export async function testAiConnection(config: AiConfig): Promise<string> {
  assertReady(config, { requireEnabled: false })
  const content = await chat(
    config,
    [
      { role: 'system', content: 'Reply with the single word: pong' },
      { role: 'user', content: 'ping' },
    ],
    { maxTokens: 16 },
  )
  return content.trim() || '连接成功'
}

export function describeAiError(error: unknown): string {
  if (error instanceof AiRequestError) return error.message
  if (error instanceof AiResponseError) return `AI 返回内容无法解析：${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}

/* ---------------------------------------------------------------- 协议适配 */

async function chat(config: AiConfig, messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
  if (config.protocol === 'anthropic') return chatAnthropic(config, messages, options)
  if (config.protocol === 'gemini') return chatGemini(config, messages, options)
  return chatOpenAi(config, messages, options)
}

async function chatOpenAi(config: AiConfig, messages: ChatMessage[], options: ChatOptions): Promise<string> {
  const body: Record<string, unknown> = {
    model: options.model ?? config.model,
    temperature: options.temperature ?? 0.2,
    messages,
  }
  if (options.maxTokens) body.max_tokens = options.maxTokens
  if (options.json) body.response_format = { type: 'json_object' }

  const data = await postJson(
    joinUrl(config.baseUrl, 'chat/completions'),
    { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
    body,
  )
  const choices = (data as { choices?: unknown }).choices
  if (!Array.isArray(choices) || choices.length === 0) return ''
  const message = (choices[0] as { message?: { content?: unknown } }).message
  const content = message?.content
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string'
          ? (part as { text: string }).text
          : '',
      )
      .join('')
  }
  return ''
}

async function chatAnthropic(config: AiConfig, messages: ChatMessage[], options: ChatOptions): Promise<string> {
  const system = messages
    .filter((message) => message.role === 'system')
    .map((message) => (typeof message.content === 'string' ? message.content : textOf(message.content)))
    .join('\n\n')

  const turns = messages
    .filter((message) => message.role !== 'system')
    .map((message) => {
      const content =
        typeof message.content === 'string'
          ? message.content
          : message.content
              .filter((part): part is TextPart => part.type === 'text')
              .map((part) => part.text)
              .join('\n')
      return { role: message.role === 'assistant' ? 'assistant' : 'user', content }
    })

  const body: Record<string, unknown> = {
    model: options.model ?? config.model,
    max_tokens: options.maxTokens ?? 4096,
    temperature: options.temperature ?? 0.2,
    messages: turns,
  }
  if (system) body.system = system

  const data = await postJson(
    joinUrl(config.baseUrl, 'messages'),
    {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body,
  )
  const blocks = (data as { content?: unknown }).content
  if (!Array.isArray(blocks)) return ''
  return blocks.map((block) => (block && typeof block === 'object' ? String((block as { text?: unknown }).text ?? '') : '')).join('')
}

async function chatGemini(config: AiConfig, messages: ChatMessage[], options: ChatOptions): Promise<string> {
  const system = messages
    .filter((message) => message.role === 'system')
    .map((message) => (typeof message.content === 'string' ? message.content : textOf(message.content)))
    .join('\n\n')

  const contents = messages
    .filter((message) => message.role !== 'system')
    .map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts:
        typeof message.content === 'string'
          ? [{ text: message.content }]
          : message.content.map(geminiPart),
    }))

  const generationConfig: Record<string, unknown> = {
    temperature: options.temperature ?? 0.2,
    maxOutputTokens: options.maxTokens ?? 4096,
  }
  if (options.json) generationConfig.responseMimeType = 'application/json'

  const body: Record<string, unknown> = {
    contents,
    generationConfig,
  }
  if (system) body.systemInstruction = { parts: [{ text: system }] }

  const model = options.model ?? config.model
  const endpoint = `${joinUrl(config.baseUrl, `models/${encodeURIComponent(model)}:generateContent`)}?key=${encodeURIComponent(config.apiKey)}`
  const data = await postJson(endpoint, { 'Content-Type': 'application/json' }, body)

  const candidates = (data as { candidates?: unknown }).candidates
  if (!Array.isArray(candidates) || candidates.length === 0) return ''
  const parts = (candidates[0] as { content?: { parts?: unknown } }).content?.parts
  if (!Array.isArray(parts)) return ''
  return parts
    .map((part) => (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string' ? (part as { text: string }).text : ''))
    .join('')
}

function geminiPart(part: ChatPart): Record<string, unknown> {
  if (part.type === 'text') return { text: part.text }
  return {
    inline_data: {
      mime_type: `audio/${part.input_audio.format}`,
      data: part.input_audio.data,
    },
  }
}

function textOf(parts: ChatPart[]): string {
  return parts
    .filter((part): part is TextPart => part.type === 'text')
    .map((part) => part.text)
    .join('\n')
}

/* ------------------------------------------------------------------ 请求层 */

async function postJson(url: string, headers: Record<string, string>, body: unknown, timeoutMs = TIMEOUT_MS): Promise<unknown> {
  const response = await request(
    url,
    { method: 'POST', headers, body: JSON.stringify(body) },
    timeoutMs,
  )
  return parseJsonBody(response)
}

async function postForm(config: AiConfig, path: string, form: FormData, timeoutMs = TRANSCRIBE_TIMEOUT_MS): Promise<unknown> {
  const response = await request(
    joinUrl(config.baseUrl, path),
    { method: 'POST', headers: { Authorization: `Bearer ${config.apiKey}` }, body: form },
    timeoutMs,
  )
  return parseJsonBody(response)
}

async function request(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs)

  try {
    let response: Response
    try {
      response = await fetch(url, { ...init, signal: controller.signal })
    } catch (error) {
      if (controller.signal.aborted) {
        throw new AiRequestError('timeout', `AI 请求超时（${Math.round(timeoutMs / 1000)} 秒），请稍后重试`)
      }
      throw new AiRequestError(
        'network',
        'AI 请求失败：网络不可达或被浏览器 CORS 拦截。请确认 Base URL 正确且服务允许跨域。',
        error instanceof Error ? error.message : undefined,
      )
    }

    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 300)
      throw httpError(response.status, detail)
    }
    return response
  } finally {
    globalThis.clearTimeout(timer)
  }
}

async function parseJsonBody(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new AiRequestError('format', 'AI 服务返回的不是 JSON')
  }
}

function httpError(status: number, detail: string): AiRequestError {
  if (status === 401 || status === 403) {
    return new AiRequestError('auth', 'API Key 无效或没有权限（401/403），请检查 Key 与模型权限', detail)
  }
  if (status === 404) {
    return new AiRequestError('config', '接口不存在（404）：请检查 Base URL，通常需要以 /v1 结尾', detail)
  }
  if (status === 429) {
    return new AiRequestError('rate', '请求过于频繁或额度不足（429），稍后再试', detail)
  }
  if (status >= 500) {
    return new AiRequestError('server', `AI 服务出错（${status}），请稍后重试`, detail)
  }
  return new AiRequestError('format', `AI 请求被拒绝（${status}）`, detail)
}

function assertReady(config: AiConfig, options: { requireEnabled: boolean }): void {
  if (options.requireEnabled && !config.enabled) {
    throw new AiRequestError('config', 'AI 功能尚未启用，请到设置里开启')
  }
  if (!config.baseUrl) throw new AiRequestError('config', '缺少 Base URL')
  if (!config.apiKey) throw new AiRequestError('config', '缺少 API Key')
  if (!config.model) throw new AiRequestError('config', '缺少模型名称')
}

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

function filenameFor(blob: Blob): string {
  const type = blob.type || 'audio/webm'
  if (type.includes('webm')) return 'answer.webm'
  if (type.includes('mp4') || type.includes('m4a')) return 'answer.mp4'
  if (type.includes('ogg')) return 'answer.ogg'
  if (type.includes('wav')) return 'answer.wav'
  return 'answer.webm'
}

async function blobToWavBase64(blob: Blob): Promise<string> {
  const { pcm, sampleRate } = await decodeAudioBlob(blob)
  return toBase64(encodeWav(pcm, sampleRate))
}
