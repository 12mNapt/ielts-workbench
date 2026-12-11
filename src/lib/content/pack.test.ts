import { describe, expect, it } from 'vitest'
import { PACK_APP, PackValidationError, parsePack } from './pack'

function readingPack(overrides: Record<string, unknown> = {}) {
  return {
    app: PACK_APP,
    schemaVersion: 1,
    id: 'pack-test-reading',
    name: '测试阅读包',
    version: '1.0.0',
    tests: [
      {
        test: {
          id: 't-reading-01',
          subject: 'reading',
          title: 'A Tiny Passage',
          difficulty: 2,
          durationSec: 1200,
          passage: [{ text: 'Paragraph one text.' }, { text: 'Paragraph two text.' }],
        },
        questions: [
          {
            id: 'q-01',
            order: 1,
            type: 'tfng',
            prompt: 'The passage has two paragraphs.',
            answer: 'TRUE',
            explanation: '原文确实有两段。',
            evidence: { paragraphIndex: 0, quote: 'Paragraph one text.' },
          },
          {
            id: 'q-02',
            order: 2,
            type: 'mcq',
            prompt: 'What is this?',
            options: [
              { key: 'A', text: 'Alpha' },
              { key: 'B', text: 'Beta' },
            ],
            answer: 'A',
            explanation: '选 A。',
          },
        ],
      },
    ],
    ...overrides,
  }
}

function listeningPack(overrides: Record<string, unknown> = {}) {
  return {
    app: PACK_APP,
    schemaVersion: 1,
    id: 'pack-test-listening',
    name: '测试听力包',
    version: '0.1.0',
    tests: [
      {
        test: {
          id: 't-listening-01',
          subject: 'listening',
          title: 'Tiny Listening',
          durationSec: 600,
          audio: {
            src: 'tts:t-listening-01',
            transcript: [{ speaker: 'A', text: 'Hello there.' }, { speaker: 'B', text: 'Hi.' }],
          },
        },
        questions: [
          {
            id: 'q-01',
            order: 1,
            type: 'gapfill',
            prompt: 'They said ______.',
            answer: 'hello',
            explanation: '第一句就是 Hello。',
            evidence: { paragraphIndex: 0, quote: 'Hello there.', timeSec: 0.4 },
          },
        ],
      },
    ],
    ...overrides,
  }
}

describe('parsePack', () => {
  it('接受合法的阅读包并规范化字段', () => {
    const pack = parsePack(readingPack())
    expect(pack.meta.id).toBe('pack-test-reading')
    expect(pack.reading).toHaveLength(1)
    expect(pack.listening).toHaveLength(0)
    const { test, questions } = pack.reading[0]
    expect(test.source).toBe('imported')
    expect(test.packId).toBe('pack-test-reading')
    expect(test.passage.map((paragraph) => paragraph.index)).toEqual([0, 1])
    expect(questions[0].answer).toBe('TRUE')
    expect(questions[0].testId).toBe('t-reading-01')
    expect(questions[1].options).toHaveLength(2)
  })

  it('接受合法的听力包并保留 transcript 与 timeSec', () => {
    const pack = parsePack(listeningPack())
    expect(pack.listening).toHaveLength(1)
    const { test, questions } = pack.listening[0]
    expect(test.audio.src).toBe('tts:t-listening-01')
    expect(test.audio.transcript).toHaveLength(2)
    expect(questions[0].evidence?.timeSec).toBe(0.4)
  })

  it('拒绝 app 标识不对的文件', () => {
    expect(() => parsePack({ ...readingPack(), app: 'something-else' })).toThrow(PackValidationError)
  })

  it('拒绝空 tests', () => {
    expect(() => parsePack({ ...readingPack(), tests: [] })).toThrow(/tests/)
  })

  it('拒绝重复的题目 id', () => {
    const pack = readingPack()
    const questions = (pack.tests as { questions: unknown[] }[])[0].questions
    questions.push({ ...(questions[1] as object) })
    expect(() => parsePack(pack)).toThrow(/重复/)
  })

  it('拒绝不在选项里的答案', () => {
    const pack = readingPack()
    const questions = (pack.tests as { questions: Record<string, unknown>[] }[])[0].questions
    questions[1].answer = 'C'
    expect(() => parsePack(pack)).toThrow(/不在选项/)
  })

  it('拒绝没有 transcript 的听力包', () => {
    const pack = listeningPack()
    const test = (pack.tests as { test: Record<string, unknown> }[])[0].test
    test.audio = { src: 'tts:x' }
    expect(() => parsePack(pack)).toThrow(/transcript/)
  })

  it('拒绝缺少答案的填空题', () => {
    const pack = readingPack()
    const questions = (pack.tests as { questions: Record<string, unknown>[] }[])[0].questions
    questions[1] = {
      id: 'q-03',
      order: 3,
      type: 'gapfill',
      prompt: 'Fill ______',
      explanation: '无答案',
    }
    expect(() => parsePack(pack)).toThrow(/answer/)
  })

  it('拒绝没有原文段落的阅读套题', () => {
    const pack = readingPack()
    ;(pack.tests as { test: Record<string, unknown> }[])[0].test.passage = []
    expect(() => parsePack(pack)).toThrow(/passage/)
  })

  it('证据越界时只警告，不整包拒绝', () => {
    const pack = readingPack()
    const questions = (pack.tests as { questions: Record<string, unknown>[] }[])[0].questions
    questions[0].evidence = { paragraphIndex: 9, quote: 'nope' }
    const parsed = parsePack(pack)
    expect(parsed.warnings.length).toBeGreaterThan(0)
    expect(parsed.reading[0].questions[0].evidence).toBeUndefined()
  })

  it('未知题型的报错会指出套题与题号', () => {
    const pack = readingPack()
    const questions = (pack.tests as { questions: Record<string, unknown>[] }[])[0].questions
    questions[1].type = 'essay'
    expect(() => parsePack(pack)).toThrow(/type 不合法/)
  })
})
