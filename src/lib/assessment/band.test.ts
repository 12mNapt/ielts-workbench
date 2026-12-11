import { describe, expect, it } from 'vitest'
import { meanToHalf, speakingBand, writingBand } from './band'

describe('meanToHalf', () => {
  it('空数组返回 0', () => {
    expect(meanToHalf([])).toBe(0)
  })

  it('平均值落到最近的 0.5', () => {
    expect(meanToHalf([6, 6, 6, 6])).toBe(6)
    expect(meanToHalf([6, 7, 6, 7])).toBe(6.5)
    expect(meanToHalf([5, 5, 5, 6])).toBe(5.5)
  })

  it('把结果夹在 0–9', () => {
    expect(meanToHalf([12, 12])).toBe(9)
    expect(meanToHalf([-1, 0])).toBe(0)
  })
})

describe('writingBand / speakingBand', () => {
  it('写作四项平均后取 0.5 粒度', () => {
    expect(writingBand({ ta: 6, cc: 7, lr: 6, gra: 7 })).toBe(6.5)
    expect(writingBand({ ta: 5, cc: 6, lr: 5, gra: 6 })).toBe(5.5)
  })

  it('口语四项同口径', () => {
    expect(speakingBand({ fluency: 7, lexis: 7, grammar: 6, pronunciation: 6 })).toBe(6.5)
    expect(speakingBand({ fluency: 8, lexis: 8, grammar: 8, pronunciation: 8 })).toBe(8)
  })
})
