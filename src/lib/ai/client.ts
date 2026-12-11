import type { AiConfig, AiFeedbackPayload, SpeakingAiFeedbackPayload } from '@/lib/types'
import { AiResponseError, buildGradeMessages, parseAiFeedback, roundBand, type GradeInput } from './prompt'
import {
  buildSpeakingMessages,
  parsePronunciationScore,
  parseSpeakingFeedback,
  type PronunciationScore,
  type SpeakingGradeInput,
} from './speaking-prompt'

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

/**
 * 调用 OpenAI 兼容的 /chat/completions 接口批改作文。
 * 兼容失败：部分服务不支持 response_format，会去掉它重试一次。
 */
export async function requestAiFeedback(config: AiConfig, input: GradeInput): Promise<AiFeedbackResult> {
  assertConfigured(config)

  const body = {
    model: config.model,
    temperature: 0.2,
    messages: buildGradeMessages(input),
    response_format: { type: 'json_object' },
  }

  try {
    const content = await chat(config, body)
    return { payload: parseAiFeedback(content), model: config.model }
  } catch (error) {
    if (error instanceof AiResponseError && error.kind === 'format') {
      // 去掉 response_format 再试一次，兼容不支持结构化输出的服务
      const { response_format: _unused, ...fallback } = body
      const content = await chat(config, fallback)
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
  assertConfigured(config)

  const body = {
    model: config.model,
    temperature: 0.2,
    messages: buildSpeakingMessages(input),
    response_format: { type: 'json_object' },
  }

  try {
    const content = await chat(config, body)
    return {
      payload: applyPronunciation(parseSpeakingFeedback(content, input.pronunciationByAi), input.pronunciationScore),
      model: config.model,
    }
  } catch (error) {
    if (error instanceof AiResponseError && error.kind === 'format') {
      const { response_format: _unused, ...fallback } = body
      const content = await chat(config, fallback)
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
 * 录音转写：调用 OpenAI 兼容的 /audio/transcriptions（whisper 等）。
 * 没有配置转写模型时抛 config 错误，调用方回落到「手动输入作答文本」。
 */
export async function transcribeAudio(config: AiConfig, blob: Blob): Promise<TranscriptionResult> {
  assertConfigured(config)
  if (!config.transcribeModel) {
    throw new AiRequestError('config', '尚未配置转写模型：设置 → AI 批改 → 转写模型（如 whisper-1）')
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
 * 大多数兼容网关并不支持 input_audio，失败时调用方需自动降级为「发音未评估」。
 */
export async function requestPronunciationFeedback(
  config: AiConfig,
  wavBase64: string,
  transcript: string,
): Promise<PronunciationScore & { model: string }> {
  assertConfigured(config)
  if (!config.audioModel) {
    throw new AiRequestError('config', '尚未配置音频评估模型（设置 → AI → 音频评估模型）')
  }

  const body = {
    model: config.audioModel,
    temperature: 0,
    messages: [
      {
        role: 'system',
        content:
          'You are an experienced IELTS Speaking examiner assessing PRONUNCIATION ONLY (0–9, 0.5 steps): clarity, stress, intonation, connected speech and intelligibility. Judge only what you hear. Return ONLY one JSON object: {"pronunciation":6.5,"note":"..."} — note is one short Chinese sentence.',
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `Assess the pronunciation of this candidate answer. Reference transcript (for context only, do NOT score grammar or vocabulary): """${transcript.slice(0, 1200)}"""`,
          },
          { type: 'input_audio', input_audio: { data: wavBase64, format: 'wav' } },
        ],
      },
    ],
  }

  const content = await chat(config, body)
  return { ...parsePronunciationScore(content), model: config.audioModel }
}

/** 设置页「测试连接」：发一条极短的请求，返回服务回显的文本。 */
export async function testAiConnection(config: AiConfig): Promise<string> {
  assertConfigured(config)
  const content = await chat(config, {
    model: config.model,
    max_tokens: 8,
    messages: [
      { role: 'system', content: 'Reply with the single word: pong' },
      { role: 'user', content: 'ping' },
    ],
  })
  return content.trim() || '连接成功'
}

export function describeAiError(error: unknown): string {
  if (error instanceof AiRequestError) return error.message
  if (error instanceof AiResponseError) return `AI 返回内容无法解析：${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}

async function chat(config: AiConfig, body: Record<string, unknown>): Promise<string> {
  const data = await postJson(config, 'chat/completions', body)
  const content = extractContent(data)
  if (!content) throw new AiRequestError('format', 'AI 返回内容为空')
  return content
}

async function postJson(config: AiConfig, path: string, body: unknown, timeoutMs = TIMEOUT_MS): Promise<unknown> {
  const response = await request(joinUrl(config.baseUrl, path), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  }, timeoutMs)
  return parseJsonBody(response)
}

async function postForm(config: AiConfig, path: string, form: FormData, timeoutMs = TRANSCRIBE_TIMEOUT_MS): Promise<unknown> {
  const response = await request(joinUrl(config.baseUrl, path), {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.apiKey}` },
    body: form,
  }, timeoutMs)
  return parseJsonBody(response)
}

async function request(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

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
    window.clearTimeout(timer)
  }
}

async function parseJsonBody(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new AiRequestError('format', 'AI 服务返回的不是 JSON')
  }
}

function extractContent(data: unknown): string {
  const choices = (data as { choices?: unknown }).choices
  if (!Array.isArray(choices) || choices.length === 0) return ''
  const message = (choices[0] as { message?: { content?: unknown } }).message
  const content = message?.content
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string' ? (part as { text: string }).text : ''))
      .join('')
  }
  return ''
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

function assertConfigured(config: AiConfig): void {
  if (!config.enabled) throw new AiRequestError('config', 'AI 功能尚未启用，请到设置里开启')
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
