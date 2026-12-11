import type { AiConfig, AiProtocol } from '@/lib/types'

export interface AiPreset {
  id: string
  label: string
  protocol: AiProtocol
  baseUrl: string
  model: string
  transcribeModel: string
  audioModel: string
  note: string
}

/**
 * 主流提供方预设：只负责填充默认值，保存后仍可任意修改。
 * 协议决定请求格式与鉴权方式，Base URL 直接决定请求发往哪里（官方 / 中转站 / 自建服务）。
 */
export const AI_PRESETS: AiPreset[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    transcribeModel: 'whisper-1',
    audioModel: 'gpt-4o-audio-preview',
    note: '官方接口：文本批改 + whisper 转写 + gpt-4o-audio 发音评估。',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-sonnet-4-5',
    transcribeModel: '',
    audioModel: '',
    note: 'Messages API：仅文本批改；不支持音频转写与发音评估，口语请在页面手动输入作答文本。',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    protocol: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
    transcribeModel: 'gemini-2.5-flash',
    audioModel: 'gemini-2.5-flash',
    note: 'generateContent：可内联音频，转写与发音评估都可用。',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    transcribeModel: '',
    audioModel: '',
    note: 'OpenAI 兼容协议：仅文本批改（写作 + 口语内容）。',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter（中转）',
    protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    transcribeModel: '',
    audioModel: '',
    note: 'OpenAI 兼容中转站：按所选模型能力，文本批改可用。',
  },
  {
    id: 'custom',
    label: '自定义 / 自建服务',
    protocol: 'openai',
    baseUrl: '',
    model: '',
    transcribeModel: '',
    audioModel: '',
    note: '填写完整 Base URL 与模型名；协议按你的服务选择，兼容 OpenAI 的网关选 OpenAI，Anthropic 选 Messages，Gemini 选 generateContent。',
  },
]

export const PROTOCOL_LABELS: Record<AiProtocol, string> = {
  openai: 'OpenAI 兼容（chat/completions）',
  anthropic: 'Anthropic Messages',
  gemini: 'Gemini generateContent',
}

export function presetById(id: string): AiPreset | undefined {
  return AI_PRESETS.find((preset) => preset.id === id)
}

export function applyPreset(config: AiConfig, presetId: string): AiConfig {
  const preset = presetById(presetId)
  if (!preset) return config
  return {
    ...config,
    provider: preset.id,
    protocol: preset.protocol,
    baseUrl: preset.baseUrl || config.baseUrl,
    model: preset.model || config.model,
    transcribeModel: preset.transcribeModel,
    audioModel: preset.audioModel,
  }
}

/** 当前协议是否支持自动转写（OpenAI 音频端点 / Gemini 内联音频）。 */
export function supportsTranscription(config: AiConfig): boolean {
  if (config.protocol === 'openai' || config.protocol === 'gemini') return Boolean(config.transcribeModel)
  return false
}

/** 当前协议是否支持音频评分（OpenAI input_audio / Gemini inline_data）。 */
export function supportsAudioGrade(config: AiConfig): boolean {
  if (config.protocol === 'openai' || config.protocol === 'gemini') return Boolean(config.audioModel)
  return false
}

export function presetLabel(provider: string): string {
  return presetById(provider)?.label ?? '自定义'
}
