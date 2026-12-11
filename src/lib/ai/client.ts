import type { AiConfig, AiFeedbackPayload, AiUsage, SpeakingAiFeedbackPayload } from '@/lib/types'
import { estimateCost } from './cost'
import { buildGradeMessages, parseAiFeedback, AiResponseError, type GradeInput } from './prompt'
import {
  buildSpeakingMessages,
  parsePronunciationScore,
  parseSpeakingFeedback,
  type SpeakingGradeInput,
} from './speaking-prompt'
import { decodeAudioBlob, encodeWav, toBase64 } from '@/lib/audio/wav'

/** 对外抛出的 AI 调用错误；按类别给出可直接展示的提示。 */
export type AiErrorKind = 'disabled' | 'auth' | 'not-found' | 'rate-limit' | 'timeout' | 'connect' | 'http' | 'parse'

export class AiRequestError extends Error {
  readonly kind: AiErrorKind
  readonly status?: number

  constructor(kind: AiErrorKind, message: string, status?: number) {
    super(message)
    this.name = 'AiRequestError'
    this.kind = kind
    this.status = status
  }
}

export function describeAiError(error: unknown): string {
  if (error instanceof AiRequestError) return error.message
  if (error instanceof AiResponseError) return `AI 返回内容无法解析：${error.message}`
  if (error instanceof Error) return error.message
  return '未知错误'
}

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

function assertReady(config: AiConfig, requireEnabled = true): void {
  if (requireEnabled && !config.enabled) {
    throw new AiRequestError('disabled', 'AI 批改未启用：请在设置中打开「启用 AI 批改」并保存。')
  }
  if (requireEnabled && !config.apiKey.trim()) {
    throw new AiRequestError('disabled', '未填写 API Key：请在设置中添加后保存。')
  }
  if (!config.baseUrl.trim()) {
    throw new AiRequestError('disabled', '未填写 Base URL：请在设置中补全接口地址。')
  }
  if (!config.model.trim()) {
    throw new AiRequestError('disabled', '未填写模型名：请在设置中选择或输入模型。')
  }
}

/* ------------------------------------------------------------------ token 用量 */

interface TokenUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

interface ChatResult extends TokenUsage {
  text: string
  model: string
}

function usageFromOpenAi(json: unknown): TokenUsage {
  const usage = (json as { usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } })?.usage
  const promptTokens = usage?.prompt_tokens ?? 0
  const completionTokens = usage?.completion_tokens ?? 0
  const totalTokens = usage?.total_tokens ?? promptTokens + completionTokens
  return { promptTokens, completionTokens, totalTokens }
}

function usageFromAnthropic(json: unknown): TokenUsage {
  const usage = (json as { usage?: { input_tokens?: number; output_tokens?: number } })?.usage
  const promptTokens = usage?.input_tokens ?? 0
  const completionTokens = usage?.output_tokens ?? 0
  return { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens }
}

function usageFromGemini(json: unknown): TokenUsage {
  const usage = (
    json as { usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number } }
  )?.usageMetadata
  const promptTokens = usage?.promptTokenCount ?? 0
  const completionTokens = usage?.candidatesTokenCount ?? 0
  const totalTokens = usage?.totalTokenCount ?? promptTokens + completionTokens
  return { promptTokens, completionTokens, totalTokens }
}

/** 把 token 明细换算成带估算费用的 AiUsage（费用按配置里的单价，未知时 costUsd=0）。 */
function withCost(tokens: TokenUsage, config: AiConfig): AiUsage {
  return { ...tokens, costUsd: estimateCost(tokens, config.pricing) }
}

/* ------------------------------------------------------------------ 请求核心 */

interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface ChatOptions {
  model?: string
  maxTokens?: number
  temperature?: number
  /** 要求返回 JSON（OpenAI response_format / Gemini responseMimeType）。 */
  json?: boolean
}

function effortForOpenAi(config: AiConfig): 'low' | 'medium' | 'high' | undefined {
  if (config.reasoning === 'none') return undefined
  if (config.reasoning === 'low') return 'low'
  if (config.reasoning === 'medium') return 'medium'
  return 'high' // high 与 custom 都按高强度发送；OpenAI 协议不接受具体 token 预算
}

/** 实际发送的思考预算：none→0；low/medium/high→参考档位；custom→用户填写。 */
function budgetFor(config: AiConfig): number {
  if (config.reasoning === 'none') return 0
  if (config.reasoning === 'custom') return Math.max(0, Math.round(config.thinkingBudget))
  return config.reasoning === 'low' ? 1024 : config.reasoning === 'medium' ? 4096 : 16384
}

async function chat(config: AiConfig, messages: ChatMessage[], options: ChatOptions = {}): Promise<ChatResult> {
  assertReady(config)
  const model = options.model?.trim() || config.model.trim()
  if (config.protocol === 'anthropic') return chatAnthropic(config, messages, { ...options, model })
  if (config.protocol === 'gemini') return chatGemini(config, messages, { ...options, model })
  return chatOpenAi(config, messages, { ...options, model })
}

async function chatOpenAi(
  config: AiConfig,
  messages: ChatMessage[],
  options: ChatOptions & { model: string },
): Promise<ChatResult> {
  const body: Record<string, unknown> = {
    model: options.model,
    messages,
    max_tokens: options.maxTokens ?? 3000,
    temperature: options.temperature ?? 0.3,
  }
  if (options.json) body.response_format = { type: 'json_object' }
  const effort = effortForOpenAi(config)
  if (effort) body.reasoning_effort = effort

  let json: unknown
  try {
    json = await postJson(
      joinUrl(config.baseUrl, 'chat/completions'),
      body,
      { Authorization: `Bearer ${config.apiKey.trim()}` },
      options.json,
    )
  } catch (error) {
    // 部分兼容服务不认 response_format，去掉后重试一次。
    if (options.json && error instanceof AiRequestError && error.status === 400) {
      delete body.response_format
      json = await postJson(
        joinUrl(config.baseUrl, 'chat/completions'),
        body,
        { Authorization: `Bearer ${config.apiKey.trim()}` },
        false,
      )
    } else {
      throw error
    }
  }
  const choice = (json as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]
  const text = typeof choice?.message?.content === 'string' ? choice.message.content : ''
  if (!text.trim()) throw new AiResponseError('empty', '模型没有返回文本内容')
  return { text, model: options.model, ...usageFromOpenAi(json) }
}

async function chatAnthropic(
  config: AiConfig,
  messages: ChatMessage[],
  options: ChatOptions & { model: string },
): Promise<ChatResult> {
  const system = messages
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n\n')
  const conversation = messages
    .filter((message) => message.role !== 'system')
    .map((message) => ({ role: message.role, content: message.content }))
  const budget = budgetFor(config)
  const body: Record<string, unknown> = {
    model: options.model,
    max_tokens: options.maxTokens ?? 3000,
    messages: conversation,
  }
  if (system) body.system = system
  if (budget > 0) {
    body.thinking = { type: 'enabled', budget_tokens: budget }
    // 开启 thinking 后 temperature 必须省略，且 max_tokens 需大于预算。
    body.max_tokens = Math.max(Number(body.max_tokens), budget + 1024)
  } else {
    body.temperature = options.temperature ?? 0.3
  }

  const json = (await postJson(
    joinUrl(config.baseUrl, 'messages'),
    body,
    { 'x-api-key': config.apiKey.trim(), 'anthropic-version': '2023-06-01' },
    false,
  )) as { content?: { type?: string; text?: string }[] }
  const text = (json.content ?? [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('')
  if (!text.trim()) throw new AiResponseError('empty', '模型没有返回文本内容')
  return { text, model: options.model, ...usageFromAnthropic(json) }
}

async function chatGemini(
  config: AiConfig,
  messages: ChatMessage[],
  options: ChatOptions & { model: string },
): Promise<ChatResult> {
  const system = messages
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n\n')
  const contents = messages
    .filter((message) => message.role !== 'system')
    .map((message) => ({ role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: message.content }] }))
  const generationConfig: Record<string, unknown> = {
    temperature: options.temperature ?? 0.3,
    maxOutputTokens: options.maxTokens ?? 3000,
  }
  if (options.json) generationConfig.responseMimeType = 'application/json'
  const budget = budgetFor(config)
  if (budget > 0) generationConfig.thinkingConfig = { thinkingBudget: budget }

  const body: Record<string, unknown> = { contents, generationConfig }
  if (system) body.systemInstruction = { parts: [{ text: system }] }

  const url = `${joinUrl(config.baseUrl, `models/${encodeURIComponent(options.model)}:generateContent`)}?key=${encodeURIComponent(
    config.apiKey.trim(),
  )}`
  const json = (await postJson(url, body, {}, false)) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
    usageMetadata?: unknown
  }
  const text = (json.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? '').join('')
  if (!text.trim()) throw new AiResponseError('empty', '模型没有返回文本内容')
  return { text, model: options.model, ...usageFromGemini(json) }
}

async function postJson(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  expectJson: boolean | undefined,
): Promise<unknown> {
  return request(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    },
    expectJson,
  )
}

async function postForm(url: string, form: FormData, headers: Record<string, string>): Promise<unknown> {
  return request(url, { method: 'POST', headers, body: form }, true)
}

async function request(url: string, init: RequestInit, expectJson: boolean | undefined): Promise<unknown> {
  const controller = new AbortController()
  const timeout = globalThis.setTimeout(() => controller.abort(), 90_000)
  try {
    let response: Response
    try {
      response = await fetch(url, { ...init, signal: controller.signal })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new AiRequestError('timeout', '请求超时（90 秒）。自建服务或中转站较慢，可重试一次。')
      }
      throw new AiRequestError(
        'connect',
        `无法连接 ${url.replace(/\?.*$/, '')}。请确认 Base URL 可访问；浏览器直连时还需对方允许跨域（CORS），国内网络访问境外接口可能需要代理。`,
      )
    }
    if (!response.ok) throw await httpError(response)
    if (expectJson === false) {
      const text = await response.text()
      try {
        return JSON.parse(text) as unknown
      } catch {
        return { choices: [{ message: { content: text } }] } // 兜底为纯文本回复
      }
    }
    const text = await response.text()
    try {
      return JSON.parse(text) as unknown
    } catch {
      throw new AiRequestError('http', `接口返回了非 JSON 内容：${text.slice(0, 200)}`)
    }
  } finally {
    globalThis.clearTimeout(timeout)
  }
}

async function httpError(response: Response): Promise<AiRequestError> {
  let detail = ''
  try {
    const text = await response.text()
    detail = text.slice(0, 300)
  } catch {
    /* ignore */
  }
  if (response.status === 401 || response.status === 403) {
    return new AiRequestError('auth', `鉴权失败（HTTP ${response.status}）：API Key 无效、过期或没有该模型权限。`, response.status)
  }
  if (response.status === 404) {
    return new AiRequestError(
      'not-found',
      `接口或模型不存在（HTTP 404）：检查 Base URL 路径与模型名（如 /v1 是否重复或缺失）。`,
      response.status,
    )
  }
  if (response.status === 429) {
    return new AiRequestError('rate-limit', '请求过于频繁或额度不足（HTTP 429），请稍后重试或检查账户余额。', response.status)
  }
  if (response.status >= 500) {
    return new AiRequestError('http', `服务端错误（HTTP ${response.status}），可重试。${detail ? `\n${detail}` : ''}`, response.status)
  }
  return new AiRequestError('http', `请求失败（HTTP ${response.status}）：${detail || response.statusText}`, response.status)
}

/* ------------------------------------------------------------------ 对外能力 */

export interface GradeResult<T> {
  payload: T
  model: string
  usage: AiUsage
}

export async function requestAiFeedback(config: AiConfig, input: GradeInput): Promise<GradeResult<AiFeedbackPayload>> {
  assertReady(config)
  const { text, model, ...tokens } = await chat(config, buildGradeMessages(input), { json: true })
  return { payload: parseAiFeedback(text), model, usage: withCost(tokens, config) }
}

export async function requestSpeakingFeedback(
  config: AiConfig,
  input: SpeakingGradeInput,
): Promise<GradeResult<SpeakingAiFeedbackPayload>> {
  assertReady(config)
  const { text, model, ...tokens } = await chat(config, buildSpeakingMessages(input), { json: true })
  const payload = parseSpeakingFeedback(text, Boolean(input.pronunciationByAi))
  return { payload, model, usage: withCost(tokens, config) }
}

export interface PronunciationResult {
  score: number
  note: string
  model: string
  usage: AiUsage
}

const PRONUNCIATION_INSTRUCTION = `You are rating the PRONUNCIATION of an IELTS speaking answer from its audio. Reply with ONLY a JSON object: {"pronunciation": <number 0-9 in 0.5 steps>, "note": "<one short sentence in Chinese>"}. Judge intelligibility, word stress, rhythm and intonation. Be strict: most band 6-7 candidates should get 5.5-6.5.`

export async function requestPronunciationFeedback(
  config: AiConfig,
  audio: Blob | string,
  transcript: string,
): Promise<PronunciationResult> {
  assertReady(config)
  if (!config.audioModel.trim()) {
    throw new AiRequestError('disabled', '未配置音频模型：请在设置中填写支持音频输入的模型名。')
  }
  if (config.protocol === 'anthropic') {
    throw new AiRequestError('disabled', 'Anthropic Messages 协议不支持音频输入；发音评估请改用「自评，或转写后 AI 评分」。')
  }
  const snippet = transcript.trim().slice(0, 1200)
  const context = snippet ? `参考转写（仅帮助理解内容，不要据此加分）：${snippet}` : '（无转写参考，直接根据音频判分）'
  const result =
    config.protocol === 'gemini'
      ? await pronunciationViaGemini(config, audio, context)
      : await pronunciationViaOpenAi(config, audio, context)
  const parsed = parsePronunciationScore(result.text)
  return {
    score: parsed.pronunciation,
    note: parsed.note,
    model: config.audioModel,
    usage: withCost(result.usage, config),
  }
}

async function pronunciationViaOpenAi(
  config: AiConfig,
  audio: Blob | string,
  context: string,
): Promise<{ text: string; usage: TokenUsage }> {
  const audioBase64 = await audioToWavBase64(audio)
  const body = {
    model: config.audioModel,
    messages: [
      { role: 'system', content: `${PRONUNCIATION_INSTRUCTION}\n${context}` },
      {
        role: 'user',
        content: [
          { type: 'text', text: '请给这段录音的发音打分，只返回 JSON。' },
          { type: 'input_audio', input_audio: { data: audioBase64, format: 'wav' } },
        ],
      },
    ],
  }
  const json = await postJson(
    joinUrl(config.baseUrl, 'chat/completions'),
    body,
    { Authorization: `Bearer ${config.apiKey.trim()}` },
    false,
  )
  const choice = (json as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]
  const text = typeof choice?.message?.content === 'string' ? choice.message.content : ''
  if (!text.trim()) throw new AiResponseError('empty', '音频模型没有返回内容')
  return { text, usage: usageFromOpenAi(json) }
}

async function pronunciationViaGemini(
  config: AiConfig,
  audio: Blob | string,
  context: string,
): Promise<{ text: string; usage: TokenUsage }> {
  const audioBase64 = await audioToWavBase64(audio)
  const body = {
    systemInstruction: { parts: [{ text: `${PRONUNCIATION_INSTRUCTION}\n${context}` }] },
    contents: [
      {
        role: 'user',
        parts: [
          { text: '请给这段录音的发音打分，只返回 JSON。' },
          { inline_data: { mime_type: 'audio/wav', data: audioBase64 } },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, maxOutputTokens: 400 },
  }
  const url = `${joinUrl(config.baseUrl, `models/${encodeURIComponent(config.audioModel)}:generateContent`)}?key=${encodeURIComponent(
    config.apiKey.trim(),
  )}`
  const json = (await postJson(url, body, {}, false)) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = (json.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? '').join('')
  if (!text.trim()) throw new AiResponseError('empty', '音频模型没有返回内容')
  return { text, usage: usageFromGemini(json) }
}

/* ------------------------------------------------------------------ 转写 */

export interface TranscriptionResult {
  text: string
  durationSec: number
  model: string
}

export async function transcribeAudio(config: AiConfig, audio: Blob): Promise<TranscriptionResult> {
  assertReady(config)
  if (!config.transcribeModel.trim()) {
    throw new AiRequestError('disabled', '未配置转写模型：可在设置中填写，或直接手动输入作答文本。')
  }
  if (config.protocol === 'anthropic') {
    throw new AiRequestError('disabled', 'Anthropic Messages 协议不支持音频转写；可改用 OpenAI/Gemini，或手动输入作答文本。')
  }
  const startedAt = Date.now()

  if (config.protocol === 'gemini') {
    const base64 = await audioToWavBase64(audio)
    const body = {
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Transcribe this spoken IELTS speaking answer verbatim. Output only the transcript, no commentary.' },
            { inline_data: { mime_type: 'audio/wav', data: base64 } },
          ],
        },
      ],
      generationConfig: { temperature: 0, maxOutputTokens: 2000 },
    }
    const url = `${joinUrl(config.baseUrl, `models/${encodeURIComponent(config.transcribeModel)}:generateContent`)}?key=${encodeURIComponent(
      config.apiKey.trim(),
    )}`
    const json = (await postJson(url, body, {}, false)) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    }
    const text = (json.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? '')
      .join('')
      .trim()
    if (!text) throw new AiResponseError('empty', '转写结果为空')
    return { text, model: config.transcribeModel, durationSec: Math.max(1, Math.round((Date.now() - startedAt) / 1000)) }
  }

  const extension = audio.type.includes('ogg') ? 'ogg' : audio.type.includes('mp4') ? 'm4a' : 'webm'
  const form = new FormData()
  form.append('file', audio, `answer.${extension}`)
  form.append('model', config.transcribeModel)
  form.append('language', 'en')
  form.append('response_format', 'json')
  const json = (await postForm(joinUrl(config.baseUrl, 'audio/transcriptions'), form, {
    Authorization: `Bearer ${config.apiKey.trim()}`,
  })) as { text?: string }
  if (!json.text?.trim()) throw new AiResponseError('empty', '转写结果为空')
  return {
    text: json.text.trim(),
    model: config.transcribeModel,
    durationSec: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
  }
}

/* ------------------------------------------------------------------ 连接测试 */

export interface ConnectionResult {
  text: string
  model: string
  usage: AiUsage
}

/**
 * 用当前填写的配置（允许尚未启用/未保存）发一条最小请求，真实跑通所选协议与模型。
 * 用户点击「测试连接」时应该看到模型真实回复，而不是只校验格式。
 */
export async function testAiConnection(config: AiConfig): Promise<ConnectionResult> {
  assertReady(config, false)
  const { text, model, ...tokens } = await chat(
    { ...config, enabled: true },
    [
      { role: 'system', content: '你是接口连通性测试助手。' },
      { role: 'user', content: 'Reply with exactly: pong' },
    ],
    { maxTokens: 32, temperature: 0, json: false },
  )
  return { text: text.trim().slice(0, 120), model, usage: withCost(tokens, config) }
}

/* ------------------------------------------------------------------ 音频工具 */

async function audioToWavBase64(source: Blob | string): Promise<string> {
  if (typeof source === 'string') return source
  const { pcm, sampleRate } = await decodeAudioBlob(source)
  return toBase64(encodeWav(pcm, sampleRate))
}
