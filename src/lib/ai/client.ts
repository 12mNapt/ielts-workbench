import type { AiConfig, AiFeedbackPayload } from '@/lib/types'
import { AiResponseError, buildGradeMessages, parseAiFeedback, type GradeInput } from './prompt'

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

export interface AiFeedbackResult {
  payload: AiFeedbackPayload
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

async function chat(
  config: AiConfig,
  body: Record<string, unknown>,
): Promise<string> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    let response: Response
    try {
      response = await fetch(joinUrl(config.baseUrl, 'chat/completions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
    } catch (error) {
      if (controller.signal.aborted) {
        throw new AiRequestError('timeout', 'AI 请求超时（90 秒），请稍后重试')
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

    let data: unknown
    try {
      data = await response.json()
    } catch {
      throw new AiRequestError('format', 'AI 服务返回的不是 JSON')
    }

    const content = extractContent(data)
    if (!content) throw new AiRequestError('format', 'AI 返回内容为空')
    return content
  } finally {
    window.clearTimeout(timer)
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
  if (!config.enabled) throw new AiRequestError('config', 'AI 批改尚未启用，请到设置里开启')
  if (!config.baseUrl) throw new AiRequestError('config', '缺少 Base URL')
  if (!config.apiKey) throw new AiRequestError('config', '缺少 API Key')
  if (!config.model) throw new AiRequestError('config', '缺少模型名称')
}

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}
