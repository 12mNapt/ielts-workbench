import { describe, expect, it } from 'vitest'
import { AiResponseError, buildGradeMessages, parseAiFeedback } from './prompt'

const validResponse = {
  overall: 6.5,
  criteria: { task: 6, coherence: 6.5, lexis: 7, grammar: 6.5 },
  summary: '结构清楚，但论证展开不足。',
  strengths: ['立场清晰'],
  improvements: ['补充具体例子', '减少模板句'],
  suggestions: [
    {
      quote: 'there are many reasons',
      issue: '表达笼统',
      suggestion: '替换为具体原因，如 rising tuition fees',
      type: 'lexis',
    },
  ],
}

function envelope(content: object | string): string {
  const text = typeof content === 'string' ? content : JSON.stringify(content)
  return `\`\`\`json\n${text}\n\`\`\``
}

describe('parseAiFeedback', () => {
  it('从围栏代码块中提取 JSON', () => {
    const feedback = parseAiFeedback(envelope(validResponse))

    expect(feedback.overall).toBe(6.5)
    expect(feedback.criteria.task).toBe(6)
    expect(feedback.suggestions).toHaveLength(1)
    expect(feedback.suggestions[0].type).toBe('lexis')
  })

  it('overall 缺失时取四项平均值并保留 0.5 精度', () => {
    const feedback = parseAiFeedback(
      envelope({
        ...validResponse,
        overall: undefined,
        criteria: { task: 5, coherence: 6, lexis: 6, grammar: 7 },
      }),
    )

    expect(feedback.overall).toBe(6)
  })

  it('越界分数被截断到 0–9 并取整到 0.5', () => {
    const feedback = parseAiFeedback(
      envelope({
        ...validResponse,
        overall: 12,
        criteria: { task: -3, coherence: 9.5, lexis: 7.3, grammar: 6 },
      }),
    )

    expect(feedback.overall).toBe(9)
    expect(feedback.criteria.task).toBe(0)
    expect(feedback.criteria.lexis).toBe(7.5)
  })

  it('缺少四项评分时抛错并可由调用方回落', () => {
    expect(() => parseAiFeedback(envelope({ ...validResponse, criteria: { task: 6 } }))).toThrow(AiResponseError)
  })

  it('没有 JSON 时抛 format 错误', () => {
    expect(() => parseAiFeedback('抱歉，我无法评分。')).toThrow(AiResponseError)
  })

  it('过滤不完整的建议并回退非法 type', () => {
    const feedback = parseAiFeedback(
      envelope({
        ...validResponse,
        suggestions: [
          { quote: 'ok', issue: 'x' },
          { quote: 'text', issue: '问题', suggestion: '改法', type: 'unknown' },
        ],
      }),
    )

    expect(feedback.suggestions).toHaveLength(1)
    expect(feedback.suggestions[0].type).toBe('grammar')
  })
})

describe('buildGradeMessages', () => {
  it('包含题目、作文原文与字数不足警告', () => {
    const messages = buildGradeMessages({
      task: 2,
      promptTitle: '大学教育是否应免费',
      promptText: 'Some people think university education should be free for all students.',
      essay: 'University education should be free.',
      wordCount: 5,
      minWords: 250,
    })

    expect(messages).toHaveLength(2)
    expect(messages[0].content).toContain('band descriptors')
    expect(messages[1].content).toContain('Some people think university education should be free')
    expect(messages[1].content).toContain('University education should be free.')
    expect(messages[1].content).toContain('UNDER the minimum length')
  })

  it('达到字数时不出现警告', () => {
    const messages = buildGradeMessages({
      task: 1,
      promptTitle: '图表',
      promptText: 'The chart shows...',
      essay: 'a '.repeat(160),
      wordCount: 160,
      minWords: 150,
    })

    expect(messages[1].content).not.toContain('UNDER the minimum length')
  })
})
