import { describe, expect, it } from 'vitest'
import { buildStudyReport } from '@/lib/report'

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime()

function baseInput() {
  return {
    attempts: [] as { submittedAt: number; subject: 'reading' | 'listening'; total: number }[],
    errors: [] as { reason: 'vocab' | 'locate' | 'paraphrase' | 'time' | 'careless' | null }[],
    vocab: { due: 0, newCount: 0, reviews: 0 },
    essays: 0,
    speaking: 0,
    drafts: 0,
    now: NOW,
  }
}

describe('学习报告', () => {
  it('固定 7 天窗口，按天统计练习与题量', () => {
    const input = baseInput()
    input.attempts = [
      { submittedAt: NOW, subject: 'reading', total: 13 },
      { submittedAt: NOW - 1000, subject: 'reading', total: 13 },
      { submittedAt: NOW - DAY, subject: 'listening', total: 10 },
      { submittedAt: NOW - 10 * DAY, subject: 'reading', total: 40 },
    ]
    const report = buildStudyReport(input, NOW)

    expect(report.days).toHaveLength(7)
    expect(report.days.at(-1)?.attempts).toBe(2)
    expect(report.days.at(-1)?.questions).toBe(26)
    expect(report.days.at(-2)?.attempts).toBe(1)
    expect(report.totals).toEqual({ attempts: 3, questions: 36 })
    expect(report.modules.reading).toBe(3)
    expect(report.modules.listening).toBe(1)
  })

  it('错因按数量降序并映射中文标签', () => {
    const input = baseInput()
    input.errors = [
      { reason: 'vocab' },
      { reason: 'vocab' },
      { reason: 'vocab' },
      { reason: 'careless' },
      { reason: 'careless' },
      { reason: 'locate' },
      { reason: null },
    ]
    const report = buildStudyReport(input, NOW)
    expect(report.errorReasons.map((item) => item.reason)).toEqual(['vocab', 'careless', 'locate'])
    expect(report.errorReasons[0].count).toBe(3)
    expect(report.errorReasons[0].label).toBe('词汇不认识')
  })

  it('有到期词 / 未攻克错题 / 草稿时生成对应建议', () => {
    const input = baseInput()
    input.errors = [{ reason: 'time' }]
    input.vocab = { due: 6, newCount: 20, reviews: 12 }
    input.drafts = 2
    const report = buildStudyReport(input, NOW)
    expect(report.advice.length).toBeGreaterThanOrEqual(3)
    expect(report.advice[0]).toContain('6 个词到期')
    expect(report.advice[1]).toContain('1 道未攻克')
    expect(report.advice[2]).toContain('2 篇作文草稿')
  })

  it('数据为空时给出起步建议', () => {
    const report = buildStudyReport(baseInput(), NOW)
    expect(report.totals).toEqual({ attempts: 0, questions: 0 })
    expect(report.advice).toHaveLength(1)
    expect(report.advice[0]).toContain('本周还没有练习记录')
  })
})
