import type { AiPricing, AiUsage } from '@/lib/types'

/** 按每百万 token 单价估算一次调用的费用（USD）。单价为 0 表示未知。 */
export function estimateCost(
  tokens: { promptTokens: number; completionTokens: number },
  pricing: AiPricing,
): number {
  const input = Math.max(0, tokens.promptTokens)
  const output = Math.max(0, tokens.completionTokens)
  if (!pricing.inputPerM && !pricing.outputPerM) return 0
  return (input / 1_000_000) * pricing.inputPerM + (output / 1_000_000) * pricing.outputPerM
}

/** 把 token 数格式化成 1,234 / 12.3k 形式。 */
export function formatTokens(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0'
  if (value >= 1000) {
    const k = value / 1000
    return `${k >= 100 ? Math.round(k) : (Math.round(k * 10) / 10).toString()}k`
  }
  return String(Math.round(value))
}

/** 费用显示：小于 $0.0001 时给出 <$0.0001，避免一长串 0。 */
export function formatCost(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0'
  if (usd < 0.0001) return '<$0.0001'
  if (usd < 0.01) return `$${usd.toFixed(4)}`
  if (usd < 1) return `$${usd.toFixed(3)}`
  return `$${usd.toFixed(2)}`
}

/** 一行摘要：约 12.3k tokens · ≈$0.004（单价仅估算） */
export function usageSummary(usage: AiUsage | undefined, pricing?: AiPricing): string {
  if (!usage) return ''
  const tokens = `约 ${formatTokens(usage.totalTokens)} tokens`
  if (usage.costUsd > 0) return `${tokens} · ≈${formatCost(usage.costUsd)}（按单价估算）`
  if (pricing && (pricing.inputPerM > 0 || pricing.outputPerM > 0)) {
    return `${tokens} · ≈${formatCost(estimateCost(usage, pricing))}（按单价估算）`
  }
  return `${tokens} · 未配置单价，费用未知`
}
