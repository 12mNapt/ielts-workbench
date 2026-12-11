import { describe, expect, it } from 'vitest'
import { VOCABULARY } from '@/content/vocabulary'
import { containsTerm, maskTermInExample } from '@/lib/vocab/inflections'

const THEME_COUNTS: Record<string, number> = {
  环境: 20,
  教育: 22,
  科技: 24,
  社会: 24,
  健康: 20,
  经济: 20,
  传媒: 18,
}

describe('内置词汇', () => {
  it('共 148 个词，覆盖 7 个主题', () => {
    expect(VOCABULARY).toHaveLength(148)
    const themes = new Set(VOCABULARY.flatMap((word) => word.tags))
    expect(themes.size).toBe(7)
  })

  it('每个主题词数符合预期', () => {
    for (const [theme, count] of Object.entries(THEME_COUNTS)) {
      const actual = VOCABULARY.filter((word) => word.tags.includes(theme)).length
      expect(actual, `${theme} 词数`).toBe(count)
    }
  })

  it('id 唯一且格式统一', () => {
    const ids = VOCABULARY.map((word) => word.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^v-[a-z]+$/)
  })

  it('必要字段完整、音标与例句可读', () => {
    for (const word of VOCABULARY) {
      expect(word.term.length, word.id).toBeGreaterThan(1)
      expect(word.meaning.length, word.id).toBeGreaterThanOrEqual(1)
      expect(word.phonetic, word.id).toMatch(/^\/.+\/$/)
      expect(word.example, word.id).toBeTruthy()
      expect(word.exampleCn, word.id).toBeTruthy()
      expect(word.synonyms.length, word.id).toBeGreaterThan(0)
      expect(word.example.toLowerCase(), word.id).toContain(word.term.toLowerCase().slice(0, 3))
      expect(containsTerm(word.example, word.term), word.id).toBe(true)
    }
  })

  it('例句遮词能处理常见词形变化', () => {
    expect(maskTermInExample('Farming subsidies keep food prices stable.', 'subsidy')).toContain('＿＿＿')
    expect(maskTermInExample('Cutting carbon emissions requires cooperation.', 'emission')).toContain('＿＿＿')
    expect(maskTermInExample('She is writing her thesis on planning.', 'thesis')).toContain('＿＿＿')
    expect(maskTermInExample('The city is investing in transport.', 'infrastructure')).toBe(
      'The city is investing in transport.',
    )
  })
})
