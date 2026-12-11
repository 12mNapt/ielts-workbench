import { describe, expect, it } from 'vitest'
import { countWords } from './text'

describe('countWords', () => {
  it('空文本为 0', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('   \n\t ')).toBe(0)
  })

  it('按空白切分，忽略多余空格与换行', () => {
    expect(countWords('one two three')).toBe(3)
    expect(countWords('  one   two\nthree  ')).toBe(3)
  })

  it('标点不带空格时仍算一个词', () => {
    expect(countWords('well-known process, finally.')).toBe(3)
  })
})
