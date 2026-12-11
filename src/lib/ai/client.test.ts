import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AiRequestError,
  requestAiFeedback,
  requestPronunciationFeedback,
  testAiConnection,
  transcribeAudio,
} from '@/lib/ai/client'
import type { AiConfig } from '@/lib/types'

vi.mock('@/lib/audio/wav', () => ({
  decodeAudioBlob: async () => ({ pcm: new Float32Array(160), sampleRate: 16000 }),
  encodeWav: () => new Uint8Array([65, 66, 67]),
  toBase64: () => 'QUJD',
}))

const FEEDBACK = {
  overall: 7,
  criteria: { task: 7, coherence: 7, lexis: 6.5, grammar: 7.5 },
  summary: '结构清楚',
  strengths: ['论点明确'],
  improvements: ['补充具体例子'],
  suggestions: [
    { quote: 'there are many reasons', issue: '表达笼统', suggestion: '写出具体原因', type: 'lexis' },
  ],
}

const gradeInput = {
  task: 2 as const,
  promptTitle: 'Free university education',
  promptText: 'Should university education be free?',
  essay: 'There are many reasons to support free education. '.repeat(10),
  wordCount: 200,
  minWords: 250,
}

function makeConfig(overrides: Partial<AiConfig> = {}): AiConfig {
  return {
    enabled: true,
    provider: 'custom',
    protocol: 'openai',
    baseUrl: 'https://api.example.com/v1',
    apiKey: 'sk-test',
    model: 'model-x',
    transcribeModel: '',
    audioModel: '',
    reasoning: 'none',
    thinkingBudget: 0,
    pricing: { inputPerM: 1.75, outputPerM: 14 },
    ...overrides,
  }
}

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })

function stubFetch(handler: (url: string, init: RequestInit) => Promise<Response>) {
  const spy = vi.fn(handler)
  vi.stubGlobal('fetch', spy)
  return spy
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('OpenAI 协议', () => {
  it('POST /chat/completions，携带 Bearer 与 JSON 模式，解析反馈和用量', async () => {
    const spy = stubFetch(async () =>
      jsonResponse({
        choices: [{ message: { content: JSON.stringify(FEEDBACK) } }],
        usage: { prompt_tokens: 1200, completion_tokens: 350, total_tokens: 1550 },
      }),
    )

    const result = await requestAiFeedback(makeConfig(), gradeInput)

    const [url, init] = spy.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.example.com/v1/chat/completions')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test')
    const body = JSON.parse(String(init.body)) as Record<string, any>
    expect(body.model).toBe('model-x')
    expect(body.response_format).toEqual({ type: 'json_object' })
    expect(body.reasoning_effort).toBeUndefined()
    expect(body.messages[0].role).toBe('system')

    expect(result.model).toBe('model-x')
    expect(result.payload.overall).toBe(7)
    expect(result.payload.suggestions[0].type).toBe('lexis')
    expect(result.usage.totalTokens).toBe(1550)
    expect(result.usage.costUsd).toBeCloseTo(0.007, 6)
  })

  it('推理强度 high 时发送 reasoning_effort', async () => {
    const spy = stubFetch(async () =>
      jsonResponse({ choices: [{ message: { content: JSON.stringify(FEEDBACK) } }] }),
    )
    await requestAiFeedback(makeConfig({ reasoning: 'high' }), gradeInput)
    const [, init] = spy.mock.calls[0] as [string, RequestInit]
    const body = JSON.parse(String(init.body)) as Record<string, any>
    expect(body.reasoning_effort).toBe('high')
  })
})

describe('Anthropic 协议', () => {
  it('POST /messages，x-api-key 与 system 字段，解析 usage', async () => {
    const spy = stubFetch(async () =>
      jsonResponse({
        content: [{ type: 'text', text: JSON.stringify(FEEDBACK) }],
        usage: { input_tokens: 900, output_tokens: 300 },
      }),
    )

    const result = await requestAiFeedback(
      makeConfig({ protocol: 'anthropic', provider: 'anthropic', baseUrl: 'https://api.anthropic.com/v1' }),
      gradeInput,
    )

    const [url, init] = spy.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    const headers = init.headers as Record<string, string>
    expect(headers['x-api-key']).toBe('sk-test')
    expect(headers['anthropic-version']).toBe('2023-06-01')
    const body = JSON.parse(String(init.body)) as Record<string, any>
    expect(body.model).toBe('model-x')
    expect(typeof body.system).toBe('string')
    expect(body.system).toContain('IELTS')
    expect(body.messages[0].role).toBe('user')
    expect(result.payload.overall).toBe(7)
    expect(result.usage.totalTokens).toBe(1200)
  })

  it('推理强度 medium 时发送 thinking 预算且不放 temperature', async () => {
    const spy = stubFetch(async () =>
      jsonResponse({ content: [{ type: 'text', text: JSON.stringify(FEEDBACK) }] }),
    )
    await requestAiFeedback(
      makeConfig({ protocol: 'anthropic', provider: 'anthropic', reasoning: 'medium' }),
      gradeInput,
    )
    const [, init] = spy.mock.calls[0] as [string, RequestInit]
    const body = JSON.parse(String(init.body)) as Record<string, any>
    expect(body.thinking).toEqual({ type: 'enabled', budget_tokens: 4096 })
    expect(body.max_tokens).toBeGreaterThan(4096)
    expect(body.temperature).toBeUndefined()
  })
})

describe('Gemini 协议', () => {
  it('POST models/{model}:generateContent?key=，解析 candidates 文本与 usageMetadata', async () => {
    const spy = stubFetch(async () =>
      jsonResponse({
        candidates: [{ content: { parts: [{ text: JSON.stringify(FEEDBACK) }] } }],
        usageMetadata: { promptTokenCount: 800, candidatesTokenCount: 200, totalTokenCount: 1000 },
      }),
    )

    const result = await requestAiFeedback(
      makeConfig({ protocol: 'gemini', provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' }),
      gradeInput,
    )

    const [url, init] = spy.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/model-x:generateContent?key=sk-test',
    )
    const body = JSON.parse(String(init.body)) as Record<string, any>
    expect(body.contents[0].role).toBe('user')
    expect(body.contents[0].parts[0].text).toContain('TITLE')
    expect(body.systemInstruction.parts[0].text).toContain('IELTS')
    expect(result.payload.overall).toBe(7)
    expect(result.usage.totalTokens).toBe(1000)
  })

  it('推理强度 medium 时发送 thinkingConfig', async () => {
    const spy = stubFetch(async () =>
      jsonResponse({ candidates: [{ content: { parts: [{ text: JSON.stringify(FEEDBACK) }] } }] }),
    )
    await requestAiFeedback(
      makeConfig({ protocol: 'gemini', provider: 'gemini', reasoning: 'medium' }),
      gradeInput,
    )
    const [, init] = spy.mock.calls[0] as [string, RequestInit]
    const body = JSON.parse(String(init.body)) as Record<string, any>
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 4096 })
  })
})

describe('测试连接与错误映射', () => {
  it('未启用时也能测试连接，并返回模型与用量', async () => {
    stubFetch(async () =>
      jsonResponse({
        choices: [{ message: { content: 'pong' } }],
        usage: { prompt_tokens: 20, completion_tokens: 1, total_tokens: 21 },
      }),
    )
    const reply = await testAiConnection(makeConfig({ enabled: false }))
    expect(reply.text).toBe('pong')
    expect(reply.model).toBe('model-x')
    expect(reply.usage.totalTokens).toBe(21)
  })

  it('HTTP 401 映射为 auth 错误', async () => {
    stubFetch(async () => jsonResponse({ error: 'bad key' }, 401))
    await expect(requestAiFeedback(makeConfig(), gradeInput)).rejects.toMatchObject({
      kind: 'auth',
    })
  })

  it('未填写 Key 时抛 disabled 错误', async () => {
    await expect(requestAiFeedback(makeConfig({ apiKey: '' }), gradeInput)).rejects.toMatchObject({
      kind: 'disabled',
    })
  })

  it('网络错误映射为 network 错误', async () => {
    stubFetch(async () => {
      throw new TypeError('fetch failed')
    })
    await expect(requestAiFeedback(makeConfig(), gradeInput)).rejects.toBeInstanceOf(AiRequestError)
  })
})

describe('音频转写与发音', () => {
  it('Anthropic 不支持转写，抛出 disabled', async () => {
    await expect(
      transcribeAudio(
        makeConfig({
          protocol: 'anthropic',
          provider: 'anthropic',
          baseUrl: 'https://api.anthropic.com/v1',
          transcribeModel: 'claude-sonnet-4-5',
        }),
        new Blob(['fake audio']),
      ),
    ).rejects.toMatchObject({ kind: 'disabled' })
  })

  it('Gemini 走 inline_data，返回转写文本', async () => {
    const spy = stubFetch(async () =>
      jsonResponse({ candidates: [{ content: { parts: [{ text: 'transcript text' }] } }] }),
    )

    const result = await transcribeAudio(
      makeConfig({
        protocol: 'gemini',
        provider: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        transcribeModel: 'gemini-2.5-flash',
      }),
      new Blob(['fake audio']),
    )
    const [url, init] = spy.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('models/gemini-2.5-flash:generateContent')
    const body = JSON.parse(String(init.body)) as Record<string, any>
    const parts = body.contents[0].parts as Array<Record<string, any>>
    expect(parts[1].inline_data.mime_type).toBe('audio/wav')
    expect(parts[1].inline_data.data).toBe('QUJD')
    expect(result.text).toBe('transcript text')
  })

  it('OpenAI 音频模型接收 base64 WAV 并返回发音分', async () => {
    const spy = stubFetch(async () =>
      jsonResponse({
        choices: [{ message: { content: '{"pronunciation": 6.5, "note": "连读不清"}' } }],
        usage: { prompt_tokens: 300, completion_tokens: 40, total_tokens: 340 },
      }),
    )
    const result = await requestPronunciationFeedback(
      makeConfig({ audioModel: 'gpt-4o-audio-preview' }),
      'QUJD',
      'I enjoy reading.',
    )
    const [url, init] = spy.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.example.com/v1/chat/completions')
    const body = JSON.parse(String(init.body)) as Record<string, any>
    expect(body.model).toBe('gpt-4o-audio-preview')
    expect(body.messages[1].content[1].input_audio.data).toBe('QUJD')
    expect(result.score).toBe(6.5)
    expect(result.usage.totalTokens).toBe(340)
  })
})
