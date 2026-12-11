import { describe, expect, it } from 'vitest'
import { parseCsvPack, parseVocabPackFile, VocabPackValidationError } from './vocab-pack'

const validPack = {
  app: 'ielts-workbench-vocab',
  id: 'My-Pack-01',
  name: 'Test Pack',
  version: '1.0.0',
  words: [
    {
      term: 'mitigate',
      phonetic: '/ˈmɪtɪɡeɪt/',
      pos: 'v.',
      meaning: '减轻；缓和',
      example: 'The policy aims to mitigate the effects of inflation.',
      exampleCn: '该政策旨在减轻通胀影响。',
      synonyms: ['alleviate', 'ease'],
      tags: ['环境'],
    },
    {
      term: 'incentive',
      meaning: '激励；动机',
    },
  ],
}

describe('parseVocabPackFile · JSON', () => {
  it('解析合法词库包并规范化 id', () => {
    const parsed = parseVocabPackFile(validPack)

    expect(parsed.file.id).toBe('my-pack-01')
    expect(parsed.file.words).toHaveLength(2)
    expect(parsed.warnings).toEqual([])
    expect(parsed.file.words[0]).toMatchObject({
      term: 'mitigate',
      synonyms: ['alleviate', 'ease'],
      tags: ['环境'],
    })
    expect(parsed.file.words[1]).toMatchObject({ term: 'incentive', synonyms: [], tags: [] })
  })

  it('拒绝错误的 app 标识', () => {
    expect(() => parseVocabPackFile({ ...validPack, app: 'other-app' })).toThrow(VocabPackValidationError)
  })

  it('跳过重复词条并给出警告', () => {
    const parsed = parseVocabPackFile({
      ...validPack,
      words: [
        { term: 'mitigate', meaning: '减轻' },
        { term: 'Mitigate', meaning: '缓和' },
      ],
    })

    expect(parsed.file.words).toHaveLength(1)
    expect(parsed.warnings).toEqual(['重复词条已跳过：Mitigate'])
  })

  it('缺少 meaning 时整体拒绝', () => {
    let caught: unknown
    try {
      parseVocabPackFile({ ...validPack, words: [{ term: 'mitigate' }] })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(VocabPackValidationError)
    expect((caught as VocabPackValidationError).issues[0]).toContain('缺少 meaning')
  })

  it('words 为空时拒绝', () => {
    expect(() => parseVocabPackFile({ ...validPack, words: [] })).toThrow(VocabPackValidationError)
  })
})

describe('parseVocabPackFile · CSV', () => {
  it('解析带引号与 BOM 的 CSV', () => {
    const csv = '\uFEFFterm,meaning,phonetic,example,exampleCn,synonyms,tags\nmitigate,"减轻；缓和",/ˈmɪtɪɡeɪt/,"The policy, aims to mitigate it.",减轻影响,alleviate/ease,环境\n'

    const parsed = parseVocabPackFile(csv)

    expect(parsed.file.words).toHaveLength(1)
    expect(parsed.file.words[0]).toMatchObject({
      term: 'mitigate',
      meaning: '减轻；缓和',
      example: 'The policy, aims to mitigate it.',
      exampleCn: '减轻影响',
      synonyms: ['alleviate', 'ease'],
      tags: ['环境'],
    })
  })

  it('表头缺少 term 列时拒绝', () => {
    const csv = 'word,meaning\nmitigate,减轻\n'
    expect(() => parseCsvPack(csv)).toThrow(VocabPackValidationError)
  })

  it('没有有效词条时拒绝', () => {
    const csv = 'term,meaning\n,,\n'
    expect(() => parseCsvPack(csv)).toThrow(VocabPackValidationError)
  })
})
