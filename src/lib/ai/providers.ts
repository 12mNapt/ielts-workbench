import type { AiConfig, AiPricing, AiProtocol, AiReasoningEffort } from '@/lib/types'

export type ReasoningMode = 'effort' | 'budget' | 'both'

export interface AiPreset {
  id: string
  label: string
  protocol: AiProtocol
  baseUrl: string
  /** 该家当前主推的默认模型（随官方更新维护） */
  model: string
  /** 下拉建议模型（仍可手填任意模型名） */
  models: string[]
  transcribeModel: string
  audioModel: string
  /** 每百万 token 的参考单价（USD），仅用于本地估算，可手改 */
  pricing: AiPricing
  reasoning: ReasoningMode
  docs: string
  note: string
}

/**
 * 主流提供方预设（2026-12 更新）。
 * 预设只负责填充默认值：Base URL、模型、协议、参考单价与推理参数能力，保存后仍可任意修改。
 * 默认模型选择各家当前主推版本；模型名与价格以各官方文档为准，价格仅用于估算展示。
 */
export const AI_PRESETS: AiPreset[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-5.2',
    models: ['gpt-5.2', 'gpt-5.1', 'gpt-4o'],
    transcribeModel: 'whisper-1',
    audioModel: 'gpt-4o-audio-preview',
    pricing: { inputPerM: 1.75, outputPerM: 14 },
    reasoning: 'effort',
    docs: 'https://developers.openai.com/api/docs/models',
    note: '官方 chat/completions：文本批改（默认 gpt-5.2）+ whisper 转写 + gpt-4o-audio 发音评估；支持 reasoning_effort。',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-opus-4-5',
    models: ['claude-opus-4-5', 'claude-sonnet-4-5', 'claude-haiku-4-5'],
    transcribeModel: '',
    audioModel: '',
    pricing: { inputPerM: 5, outputPerM: 25 },
    reasoning: 'budget',
    docs: 'https://platform.claude.com/docs/en/about-claude/models',
    note: 'Messages API：仅文本批改；思考预算通过 thinking.budget_tokens 控制。不支持音频转写与发音评估，口语请手动输入作答文本。',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    protocol: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-3-pro-preview',
    models: ['gemini-3-pro-preview', 'gemini-3-flash-preview', 'gemini-2.5-pro'],
    transcribeModel: 'gemini-3-flash-preview',
    audioModel: 'gemini-3-flash-preview',
    pricing: { inputPerM: 2, outputPerM: 12 },
    reasoning: 'budget',
    docs: 'https://ai.google.dev/gemini-api/docs/models',
    note: 'generateContent：可内联音频做转写与发音评估；思考预算通过 thinkingConfig.thinkingBudget 控制（token 数）。',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-v4-pro',
    models: ['deepseek-v4-pro', 'deepseek-v4-flash'],
    transcribeModel: '',
    audioModel: '',
    pricing: { inputPerM: 0, outputPerM: 0 },
    reasoning: 'effort',
    docs: 'https://api-docs.deepseek.com/quick_start/pricing',
    note: 'OpenAI 兼容协议：仅文本批改；旧别名 deepseek-chat / deepseek-reasoner 已按官方计划下线，请用 v4 模型名。',
  },
  {
    id: 'kimi',
    label: 'Kimi（Moonshot）',
    protocol: 'openai',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'kimi-k2.6',
    models: ['kimi-k2.6', 'kimi-k2.6-turbo'],
    transcribeModel: '',
    audioModel: '',
    pricing: { inputPerM: 0.95, outputPerM: 4 },
    reasoning: 'effort',
    docs: 'https://platform.kimi.com/docs/api/models-overview',
    note: 'Kimi 开放平台 OpenAI 兼容接口：文本批改；国际站可把 Base URL 换成 https://api.moonshot.ai/v1。',
  },
  {
    id: 'qwen',
    label: 'Qwen（阿里云百炼）',
    protocol: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen3.7-max',
    models: ['qwen3.7-max', 'qwen4-max', 'qwen-plus'],
    transcribeModel: '',
    audioModel: '',
    pricing: { inputPerM: 1.65, outputPerM: 4.95 },
    reasoning: 'budget',
    docs: 'https://help.aliyun.com/zh/model-studio/text-generation',
    note: '百炼 OpenAI 兼容模式：文本批改；模型名与能力以控制台为准，qwen4-max 等新模型请按官方说明选择接口。',
  },
  {
    id: 'zhipu',
    label: '智谱 GLM',
    protocol: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-5.4',
    models: ['glm-5.4', 'glm-5.1'],
    transcribeModel: '',
    audioModel: '',
    pricing: { inputPerM: 1.1, outputPerM: 3.85 },
    reasoning: 'budget',
    docs: 'https://docs.bigmodel.cn/cn/guide/start/model-overview',
    note: '智谱开放平台：OpenAI 兼容对话接口，同时支持 Anthropic Messages 协议；默认关闭保留式思考。',
  },
  {
    id: 'minimax',
    label: 'MiniMax',
    protocol: 'openai',
    baseUrl: 'https://api.minimax.cn/v1',
    model: 'MiniMax-M3',
    models: ['MiniMax-M3'],
    transcribeModel: '',
    audioModel: '',
    pricing: { inputPerM: 0, outputPerM: 0 },
    reasoning: 'effort',
    docs: 'https://platform.minimaxi.com/docs/guides/text-generation',
    note: 'MiniMax 开放平台 OpenAI 兼容接口：文本批改；旧版 M2/M2.1 已按官方计划下线，请使用 M3。',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter（聚合中转）',
    protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-5.2',
    models: ['openai/gpt-5.2', 'anthropic/claude-opus-4-5', 'google/gemini-3-pro-preview'],
    transcribeModel: '',
    audioModel: '',
    pricing: { inputPerM: 0, outputPerM: 0 },
    reasoning: 'effort',
    docs: 'https://openrouter.ai/docs',
    note: '聚合中转：模型名带厂商前缀（如 openai/gpt-5.2）；单价随所选模型变化，可在下面手填用于估算。',
  },
  {
    id: 'custom',
    label: '自定义 / 自建服务',
    protocol: 'openai',
    baseUrl: '',
    model: '',
    models: [],
    transcribeModel: '',
    audioModel: '',
    pricing: { inputPerM: 0, outputPerM: 0 },
    reasoning: 'both',
    docs: '',
    note: '填写完整 Base URL 与模型名；协议按你的服务选择：兼容 OpenAI 的网关选 OpenAI，Anthropic 选 Messages，Gemini 选 generateContent。中转站同样适用。',
  },
]

export const PROTOCOL_LABELS: Record<AiProtocol, string> = {
  openai: 'OpenAI 兼容（chat/completions）',
  anthropic: 'Anthropic Messages',
  gemini: 'Gemini generateContent',
}

export const REASONING_LABELS: Record<AiReasoningEffort, string> = {
  none: '关闭思考',
  low: '低（省 token）',
  medium: '中（平衡）',
  high: '高（更深入）',
  custom: '自定义预算',
}

/** 思考预算的档位参考值（token）。custom 时直接使用用户填写的数字。 */
export const REASONING_BUDGETS: Record<Exclude<AiReasoningEffort, 'none' | 'custom'>, number> = {
  low: 1024,
  medium: 4096,
  high: 16384,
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
    pricing: { ...preset.pricing },
    reasoning: 'none',
    thinkingBudget: 0,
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

/** 当前协议是否支持 reasoning 参数（OpenAI/DeepSeek 用 effort，Anthropic/Gemini 用预算）。 */
export function supportsReasoning(config: AiConfig): boolean {
  return config.protocol === 'openai' || config.protocol === 'anthropic' || config.protocol === 'gemini'
}

/** 实际发送的思考预算：none→0；low/medium/high→参考档位；custom→用户填写。 */
export function reasoningBudget(config: AiConfig): number {
  if (config.reasoning === 'none') return 0
  if (config.reasoning === 'custom') return Math.max(0, Math.round(config.thinkingBudget))
  return REASONING_BUDGETS[config.reasoning]
}

export function presetLabel(provider: string): string {
  return presetById(provider)?.label ?? '自定义'
}
