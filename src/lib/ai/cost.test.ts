import { describe, expect, it } from 'vitest'
import { estimateCost, formatCost, formatTokens, usageSummary } from '@/lib/ai/cost'

describe('token 用量与费用估算', () => {
  it('按每百万 token 单价计算输入与输出费用', () => {
    expect(estimateCost({ promptTokens: 1000, completionTokens: 500 }, { inputPerM: 1.75, outputPerM: 14 })).toBeCloseTo(
      0.00875,
      6,
    )
    expect(estimateCost({ promptTokens: 10, completionTokens: 2 }, { inputPerM: 0, outputPerM: 0 })).toBe(0)
    expect(estimateCost({ promptTokens: -10, completionTokens: -1 }, { inputPerM: 10, outputPerM: 10 })).toBe(0)
  })

  it('formatTokens 给出易读单位', () => {
    expect(formatTokens(0)).toBe('0')
    expect(formatTokens(999)).toBe('999')
    expect(formatTokens(1550)).toBe('1.6k')
    expect(formatTokens(123456)).toBe('123k')
    expect(formatTokens(1234567)).toBe('1235k')
  })

  it('formatCost 对极小费用给出下限提示', () => {
    expect(formatCost(0)).toBe('$0')
    expect(formatCost(0.00001)).toBe('<$0.0001')
    expect(formatCost(0.00875)).toBe('$0.0088')
    expect(formatCost(0.25)).toBe('$0.250')
    expect(formatCost(2.5)).toBe('$2.50')
  })

  it('usageSummary 组合 token 与费用', () => {
    expect(usageSummary(undefined)).toBe('')
    expect(usageSummary({ promptTokens: 1200, completionTokens: 350, totalTokens: 1550, costUsd: 0.007 })).toBe(
      '约 1.6k tokens · ≈$0.0070（按单价估算）',
    )
    expect(usageSummary({ promptTokens: 100, completionTokens: 20, totalTokens: 120, costUsd: 0 })).toBe(
      '约 120 tokens · 未配置单价，费用未知',
    )
  })
})
