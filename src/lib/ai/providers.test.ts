import { describe, expect, it } from 'vitest'
import { AI_PRESETS, applyPreset, presetById, presetLabel, reasoningBudget, supportsAudioGrade, supportsTranscription } from '@/lib/ai/providers'
import type { AiConfig } from '@/lib/types'

const base: AiConfig = {
  enabled: true,
  provider: 'custom',
  protocol: 'openai',
  baseUrl: '',
  apiKey: '',
  model: '',
  transcribeModel: '',
  audioModel: '',
  reasoning: 'none',
  thinkingBudget: 0,
  pricing: { inputPerM: 0, outputPerM: 0 },
}

describe('AI 预设', () => {
  it('覆盖 10 家提供方，id 唯一，默认模型为各家最新主推', () => {
    expect(AI_PRESETS).toHaveLength(10)
    expect(new Set(AI_PRESETS.map((p) => p.id)).size).toBe(10)
    const defaults = Object.fromEntries(AI_PRESETS.map((p) => [p.id, p.model]))
    expect(defaults).toMatchObject({
      openai: 'gpt-5.2',
      anthropic: 'claude-opus-4-5',
      gemini: 'gemini-3-pro-preview',
      deepseek: 'deepseek-v4-pro',
      kimi: 'kimi-k2.6',
      qwen: 'qwen3.7-max',
      zhipu: 'glm-5.4',
      minimax: 'MiniMax-M3',
      openrouter: 'openai/gpt-5.2',
    })
  })

  it('除自定义外都有 https Base URL 与官方文档', () => {
    for (const preset of AI_PRESETS.filter((p) => p.id !== 'custom')) {
      expect(preset.baseUrl.startsWith('https://')).toBe(true)
      expect(preset.docs.startsWith('https://')).toBe(true)
      expect(preset.model.length).toBeGreaterThan(0)
    }
  })

  it('applyPreset 替换协议、地址、模型，并把推理回到关闭', () => {
    const applied = applyPreset(base, 'anthropic')
    expect(applied.provider).toBe('anthropic')
    expect(applied.protocol).toBe('anthropic')
    expect(applied.baseUrl).toBe('https://api.anthropic.com/v1')
    expect(applied.model).toBe('claude-opus-4-5')
    expect(applied.reasoning).toBe('none')
    expect(applied.pricing).toEqual({ inputPerM: 5, outputPerM: 25 })
    expect(applied.apiKey).toBe('')
  })

  it('音频能力按协议与模型能力判断', () => {
    expect(supportsTranscription({ ...base, protocol: 'openai', transcribeModel: 'whisper-1' })).toBe(true)
    expect(supportsTranscription({ ...base, protocol: 'anthropic', transcribeModel: 'claude-opus-4-5' })).toBe(false)
    expect(supportsAudioGrade({ ...base, protocol: 'openai', audioModel: 'gpt-4o-audio-preview' })).toBe(true)
    expect(supportsAudioGrade({ ...base, protocol: 'anthropic', audioModel: 'claude-opus-4-5' })).toBe(false)
  })

  it('reasoningBudget 映射档位，custom 用用户预算', () => {
    expect(reasoningBudget({ ...base, reasoning: 'none' })).toBe(0)
    expect(reasoningBudget({ ...base, reasoning: 'low' })).toBe(1024)
    expect(reasoningBudget({ ...base, reasoning: 'medium' })).toBe(4096)
    expect(reasoningBudget({ ...base, reasoning: 'high' })).toBe(16384)
    expect(reasoningBudget({ ...base, reasoning: 'custom', thinkingBudget: 6000 })).toBe(6000)
  })

  it('presetById / presetLabel 处理未知 id', () => {
    expect(presetById('gemini')?.label).toContain('Gemini')
    expect(presetById('nope')).toBeUndefined()
    expect(presetLabel('kimi')).toContain('Kimi')
    expect(presetLabel('nope')).toBe('自定义')
  })
})
