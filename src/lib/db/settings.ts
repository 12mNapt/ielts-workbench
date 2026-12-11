import type { AiConfig, AiProfile } from '@/lib/types'
import { db } from './schema'

const AI_CONFIG_KEY = 'aiConfig'
const AI_PROFILES_KEY = 'aiProfiles'
const ACTIVE_PROFILE_KEY = 'aiProfile'

export const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  provider: 'openai',
  protocol: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-5.2',
  transcribeModel: 'whisper-1',
  audioModel: 'gpt-4o-audio-preview',
  reasoning: 'none',
  thinkingBudget: 0,
  pricing: { inputPerM: 1.75, outputPerM: 14 },
}

async function getSetting(key: string): Promise<unknown> {
  const row = await db.settings.get(key)
  return row?.value
}

async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value })
}

function toNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback
}

/** 兼容旧版配置：缺失字段补默认值。Key 只存本地 IndexedDB。 */
export function normalizeAiConfig(raw: unknown): AiConfig {
  const base = { ...DEFAULT_AI_CONFIG, pricing: { ...DEFAULT_AI_CONFIG.pricing } }
  if (!raw || typeof raw !== 'object') return base
  const value = raw as Partial<AiConfig>
  const reasoning = value.reasoning
  const validReasoning =
    reasoning === 'none' || reasoning === 'low' || reasoning === 'medium' || reasoning === 'high' || reasoning === 'custom'
      ? reasoning
      : 'none'
  const protocol = value.protocol === 'anthropic' || value.protocol === 'gemini' ? value.protocol : 'openai'
  return {
    enabled: Boolean(value.enabled),
    provider: typeof value.provider === 'string' && value.provider ? value.provider : base.provider,
    protocol,
    baseUrl: typeof value.baseUrl === 'string' ? value.baseUrl : base.baseUrl,
    apiKey: typeof value.apiKey === 'string' ? value.apiKey : '',
    model: typeof value.model === 'string' ? value.model : base.model,
    transcribeModel: typeof value.transcribeModel === 'string' ? value.transcribeModel : base.transcribeModel,
    audioModel: typeof value.audioModel === 'string' ? value.audioModel : base.audioModel,
    reasoning: validReasoning,
    thinkingBudget: toNumber(value.thinkingBudget, 0),
    pricing: {
      inputPerM: toNumber(value.pricing?.inputPerM, base.pricing.inputPerM),
      outputPerM: toNumber(value.pricing?.outputPerM, base.pricing.outputPerM),
    },
  }
}

export async function getAiConfig(): Promise<AiConfig> {
  return normalizeAiConfig(await getSetting(AI_CONFIG_KEY))
}

export async function saveAiConfig(config: AiConfig): Promise<void> {
  await setSetting(AI_CONFIG_KEY, normalizeAiConfig(config))
}

export function isAiConfigured(config: AiConfig): boolean {
  return config.enabled && config.apiKey.trim().length > 0 && config.baseUrl.trim().length > 0 && config.model.trim().length > 0
}

/* ------------------------------------------------------------------ 多套配置 */

export async function getAiProfiles(): Promise<AiProfile[]> {
  const raw = await getSetting(AI_PROFILES_KEY)
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is Partial<AiProfile> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id : `prof-${Math.random().toString(36).slice(2, 9)}`,
      name: typeof item.name === 'string' && item.name ? item.name : '未命名配置',
      config: normalizeAiConfig(item.config),
      updatedAt: toNumber(item.updatedAt, 0),
    }))
}

export async function saveAiProfiles(profiles: AiProfile[]): Promise<void> {
  await setSetting(
    AI_PROFILES_KEY,
    profiles.map((profile) => ({
      id: profile.id,
      name: profile.name,
      config: normalizeAiConfig(profile.config),
      updatedAt: profile.updatedAt,
    })),
  )
}

export async function getActiveProfileId(): Promise<string> {
  const value = await getSetting(ACTIVE_PROFILE_KEY)
  return typeof value === 'string' ? value : ''
}

export async function setActiveProfileId(id: string): Promise<void> {
  await setSetting(ACTIVE_PROFILE_KEY, id)
}
