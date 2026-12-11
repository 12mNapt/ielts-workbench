import { describe, expect, it } from 'vitest'
import { MAX_BOX, VOCAB_INTERVALS_HOURS, scheduleVocab } from './srs'

const HOUR = 3_600_000

describe('scheduleVocab', () => {
  it('known 从 0 档直接升到 2 档，并按 24 小时安排', () => {
    const now = 1_000
    const result = scheduleVocab(0, 'known', 0, now)
    expect(result.box).toBe(2)
    expect(result.dueAt).toBe(now + VOCAB_INTERVALS_HOURS[2] * HOUR)
    expect(result.lapses).toBe(0)
  })

  it('fuzzy 只升一档', () => {
    const result = scheduleVocab(3, 'fuzzy', 1, 0)
    expect(result.box).toBe(4)
    expect(result.lapses).toBe(1)
  })

  it('forgot 回到 0 档、4 小时后重来，并累计遗忘次数', () => {
    const result = scheduleVocab(4, 'forgot', 2, 0)
    expect(result.box).toBe(0)
    expect(result.dueAt).toBe(VOCAB_INTERVALS_HOURS[0] * HOUR)
    expect(result.lapses).toBe(3)
  })

  it('不会超过最高档', () => {
    const result = scheduleVocab(MAX_BOX, 'known', 0, 0)
    expect(result.box).toBe(MAX_BOX)
  })

  it('对异常档位做收敛', () => {
    expect(scheduleVocab(-3, 'fuzzy', 0, 0).box).toBe(1)
    expect(scheduleVocab(99, 'known', 0, 0).box).toBe(MAX_BOX)
  })
})
