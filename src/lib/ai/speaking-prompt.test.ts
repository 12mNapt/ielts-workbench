import { describe, expect, it } from 'vitest'
import {
  buildSpeakingMessages,
  parseSpeakingFeedback,
  parsePronunciationScore,
} from './speaking-prompt'
import { AiResponseError } from './prompt'

const base = {
  overall: 7,
  criteria: { fluency: 7, lexis: 7, grammar: 7, pronunciation: 6.5 },
  summary: '整体流畅，词汇有提升空间。',
  strengths: ['观点清楚'],
  improvements: ['减少填充词'],
  suggestions: [
    { quote: 'i think that', issue: '填充表达', suggestion: '直接用具体理由开头', type: 'lexis' },
    { quote: '', issue: '缺引文', suggestion: '应被丢弃', type: 'grammar' },
  ],
}

describe('parseSpeakingFeedback', () => {
  it('发音不可用时置空并按内容三项合成 Band', () => {
    const payload = parseSpeakingFeedback(JSON.stringify(base), false)
    expect(payload.criteria.pronunciation).toBeNull()
    expect(payload.pronunciationByAi).toBe(false)
    expect(payload.overall).toBe(7)
    expect(payload.suggestions).toHaveLength(1)
  })

  it('音频模型给出分时按四项均值四舍五入到 0.5', () => {
    const payload = parseSpeakingFeedback(
      JSON.stringify({
        ...base,
        criteria: { fluency: 7, lexis: 7, grammar: 7, pronunciation: 8 },
      }),
      true,
    )
    expect(payload.criteria.pronunciation).toBe(8)
    expect(payload.overall).toBe(7.5)
  })

  it('即使模型返回发音分，无音频证据也拒绝采用', () => {
    const payload = parseSpeakingFeedback(JSON.stringify(base), false)
    expect(payload.criteria.pronunciation).toBeNull()
  })

  it('缺少内容三项评分时报错', () => {
    expect(() =>
      parseSpeakingFeedback(JSON.stringify({ criteria: { fluency: 6 } }), false),
    ).toThrow(AiResponseError)
  })

  it('支持 ```json 代码块包裹', () => {
    const payload = parseSpeakingFeedback('```json\n' + JSON.stringify(base) + '\n```', false)
    expect(payload.summary).toContain('流畅')
  })
})

describe('buildSpeakingMessages', () => {
  it('没有音频证据时明确要求 pronunciation 为 null', () => {
    const messages = buildSpeakingMessages({
      part: 'part1',
      title: 'Home',
      questions: ['Where do you live?'],
      transcript: 'I live in a small flat near the city centre.',
      durationSec: 20,
      wordCount: 10,
      pronunciationByAi: false,
    })
    expect(messages[1].content).toContain('NONE — set "pronunciation": null')
    expect(messages[1].content).toContain('Where do you live?')
  })
})

describe('parsePronunciationScore', () => {
  it('解析音频模型的发音分', () => {
    const score = parsePronunciationScore('{"pronunciation":"6.5","note":"清晰但重音偏平"}')
    expect(score.pronunciation).toBe(6.5)
    expect(score.note).toContain('清晰')
  })

  it('无效发音分报错', () => {
    expect(() => parsePronunciationScore('{"note":"ok"}')).toThrow(AiResponseError)
  })
})
