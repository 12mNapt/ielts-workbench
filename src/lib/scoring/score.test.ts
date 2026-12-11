import { describe, expect, it } from 'vitest'
import type { Question } from '@/lib/types'
import { bandForRaw, READING_ACADEMIC_BANDS } from './bands'
import { normalizeTfng } from './normalize'
import { scoreQuestion, spellingHint, unansweredCount } from './score'

function makeQuestion(partial: Partial<Question> = {}): Question {
  return {
    id: 'q1',
    testId: 't1',
    order: 1,
    type: 'gapfill',
    prompt: 'prompt',
    answer: '1998',
    explanation: 'explanation',
    ...partial,
  }
}

describe('填空题判分', () => {
  it('完全一致算对', () => {
    expect(scoreQuestion(makeQuestion(), '1998')).toBe(true)
  })

  it('忽略大小写、首尾空格和多余空格', () => {
    const q = makeQuestion({ answer: 'Urban Bee' })
    expect(scoreQuestion(q, 'urban bee')).toBe(true)
    expect(scoreQuestion(q, '  Urban   Bee  ')).toBe(true)
  })

  it('忽略全角字符', () => {
    const q = makeQuestion({ answer: '1998' })
    expect(scoreQuestion(q, '１９９８')).toBe(true)
  })

  it('接受 acceptable 里的等价答案', () => {
    const q = makeQuestion({ answer: '1998', acceptable: ['1998', 'in 1998'] })
    expect(scoreQuestion(q, 'in 1998')).toBe(true)
  })

  it('空答案判错', () => {
    expect(scoreQuestion(makeQuestion(), '')).toBe(false)
    expect(scoreQuestion(makeQuestion(), '   ')).toBe(false)
  })

  it('不做同义词联想', () => {
    const q = makeQuestion({ answer: 'decline' })
    expect(scoreQuestion(q, 'decrease')).toBe(false)
  })
})

describe('判断题判分', () => {
  const q = makeQuestion({ type: 'tfng', answer: 'NOT GIVEN' })

  it('识别 TFNG 的各种写法', () => {
    expect(scoreQuestion(q, 'NG')).toBe(true)
    expect(scoreQuestion(q, 'not given')).toBe(true)
    expect(scoreQuestion(q, 'N/G')).toBe(true)
    expect(scoreQuestion(q, '未提及')).toBe(true)
  })

  it('区分 TRUE / FALSE / NOT GIVEN', () => {
    expect(scoreQuestion(q, 'TRUE')).toBe(false)
    expect(scoreQuestion(q, 'FALSE')).toBe(false)
  })

  it('YES / NO 映射为 TRUE / FALSE', () => {
    const yesNo = makeQuestion({ type: 'tfng', answer: 'YES' })
    expect(scoreQuestion(yesNo, 'TRUE')).toBe(true)
    expect(normalizeTfng('No')).toBe('false')
  })

  it('无法识别的答案判错', () => {
    expect(scoreQuestion(q, 'maybe')).toBe(false)
  })
})

describe('选择题判分', () => {
  const q = makeQuestion({ type: 'mcq', answer: 'B', options: [] })

  it('大小写不敏感', () => {
    expect(scoreQuestion(q, 'b')).toBe(true)
    expect(scoreQuestion(q, 'B')).toBe(true)
  })

  it('其他选项判错', () => {
    expect(scoreQuestion(q, 'C')).toBe(false)
  })
})

describe('拼写近似提示', () => {
  it('长单词差一个字母时提示正确答案', () => {
    const q = makeQuestion({ answer: 'satellite' })
    expect(scoreQuestion(q, 'satelite')).toBe(false)
    expect(spellingHint(q, 'satelite')).toBe('satellite')
  })

  it('短答案不提示，避免误报', () => {
    const q = makeQuestion({ answer: '1998' })
    expect(spellingHint(q, '1999')).toBeNull()
  })

  it('答对时不提示', () => {
    expect(spellingHint(makeQuestion({ answer: 'satellite' }), 'satellite')).toBeNull()
  })
})

describe('Band 换算', () => {
  it('按阅读学术类表换算', () => {
    expect(bandForRaw(39, READING_ACADEMIC_BANDS)).toBe(9)
    expect(bandForRaw(38, READING_ACADEMIC_BANDS)).toBe(8.5)
    expect(bandForRaw(30, READING_ACADEMIC_BANDS)).toBe(7)
    expect(bandForRaw(23, READING_ACADEMIC_BANDS)).toBe(6)
    expect(bandForRaw(13, READING_ACADEMIC_BANDS)).toBe(4.5)
  })

  it('低于表底时返回 2.0', () => {
    expect(bandForRaw(0, READING_ACADEMIC_BANDS)).toBe(2)
    expect(bandForRaw(3, READING_ACADEMIC_BANDS)).toBe(2)
  })
})

describe('未作答计数', () => {
  it('只统计空白答案', () => {
    const questions = [makeQuestion({ id: 'a' }), makeQuestion({ id: 'b' }), makeQuestion({ id: 'c' })]
    expect(unansweredCount(questions, { a: 'x', b: '  ' })).toBe(2)
  })
})
