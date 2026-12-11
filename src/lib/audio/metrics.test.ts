import { describe, expect, it } from 'vitest'
import { analyzeFrames, wordsPerMinute, type AudioFrame } from './metrics'

const frames = (values: number[]): AudioFrame[] =>
  values.map((rms, index) => ({ t: (index * 50) / 1000, rms }))

describe('analyzeFrames', () => {
  it('空输入返回全零', () => {
    expect(analyzeFrames([])).toEqual({
      durationSec: 0,
      speechRatio: 0,
      pauseCount: 0,
      longPauseCount: 0,
      longestPauseSec: 0,
    })
  })

  it('持续说话：占比 1，无停顿', () => {
    const metrics = analyzeFrames(frames(Array(20).fill(0.2)))
    expect(metrics.speechRatio).toBe(1)
    expect(metrics.pauseCount).toBe(0)
    expect(metrics.durationSec).toBeCloseTo(1, 1)
  })

  it('识别 300ms 以上的停顿', () => {
    const pattern = [...Array(10).fill(0.2), ...Array(6).fill(0), ...Array(10).fill(0.2)]
    const metrics = analyzeFrames(frames(pattern))
    expect(metrics.pauseCount).toBe(1)
    expect(metrics.longPauseCount).toBe(0)
    expect(metrics.longestPauseSec).toBeCloseTo(0.3, 1)
  })

  it('识别 1 秒以上的长停顿', () => {
    const pattern = [...Array(5).fill(0.2), ...Array(24).fill(0), ...Array(5).fill(0.2)]
    const metrics = analyzeFrames(frames(pattern))
    expect(metrics.longPauseCount).toBe(1)
    expect(metrics.longestPauseSec).toBeGreaterThanOrEqual(1)
  })

  it('静音为主时说话占比低', () => {
    const metrics = analyzeFrames(frames([...Array(4).fill(0.2), ...Array(36).fill(0)]))
    expect(metrics.speechRatio).toBeCloseTo(0.1, 1)
  })
})

describe('wordsPerMinute', () => {
  it('按发声时长折算语速', () => {
    expect(wordsPerMinute(60, 30)).toBe(120)
  })

  it('无词或无声返回 null', () => {
    expect(wordsPerMinute(0, 30)).toBeNull()
    expect(wordsPerMinute(30, 0)).toBeNull()
  })
})
