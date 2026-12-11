import type { AiConfig } from '@/lib/types'
import { db } from './schema'

export const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
  transcribeModel: '',
  audioModel: '',
}

export async function getAiConfig(): Promise<AiConfig> {
  const row = await db.settings.get('ai')
  const value = (row?.value ?? {}) as Partial<AiConfig>
  return {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_AI_CONFIG.enabled,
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
