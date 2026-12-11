import type { AiConfig, AiProtocol } from '@/lib/types'
import { db } from './schema'

export const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  provider: 'openai',
  protocol: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
  transcribeModel: 'whisper-1',
  audioModel: 'gpt-4o-audio-preview',
}

const PROTOCOLS: AiProtocol[] = ['openai', 'anthropic', 'gemini']

export async function getAiConfig(): Promise<AiConfig> {
  const row = await db.settings.get('ai')
  const value = (row?.value ?? {}) as Partial<AiConfig>
  return {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_AI_CONFIG.enabled,
    provider: typeof value.provider === 'string' && value.provider ? value.provider : 'openai',
    protocol: PROTOCOLS.includes(value.protocol as AiProtocol)
      ? (value.protocol as AiProtocol)
      : DEFAULT_AI_CONFIG.protocol,
    baseUrl: typeof value.baseUrl === 'string' && value.baseUrl.trim() ? value.baseUrl.trim() : DEFAULT_AI_CONFIG.baseUrl,
    apiKey: typeof value.apiKey === 'string' ? value.apiKey.trim() : '',
    model: typeof value.model === 'string' && value.model.trim() ? value.model.trim() : DEFAULT_AI_CONFIG.model,
    transcribeModel: typeof value.transcribeModel === 'string' ? value.transcribeModel.trim() : '',
    audioModel: typeof value.audioModel === 'string' ? value.audioModel.trim() : '',
  }
}

export async function saveAiConfig(config: AiConfig): Promise<void> {
  await db.settings.put({
    key: 'ai',
    value: {
      enabled: config.enabled,
      provider: config.provider,
      protocol: config.protocol,
      baseUrl: config.baseUrl.trim(),
      apiKey: config.apiKey.trim(),
      model: config.model.trim(),
      transcribeModel: config.transcribeModel.trim(),
      audioModel: config.audioModel.trim(),
    },
  })
}

export function isAiConfigured(config: AiConfig): boolean {
  return Boolean(config.enabled && config.apiKey && config.model && config.baseUrl)
}
