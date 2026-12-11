/** 一段音频按固定窗口切分后的响度样本 */
export interface AudioFrame {
  /** 窗口开始的秒数 */
  t: number
  /** 窗口 RMS（0–1） */
  rms: number
}

export interface DeliveryMetrics {
  /** 音频总时长（秒） */
  durationSec: number
  /** 有声窗口占比 0–1，粗略反映「说了多少」 */
  speechRatio: number
  /** ≥300ms 的停顿次数 */
  pauseCount: number
  /** ≥1s 的长停顿次数 */
  longPauseCount: number
  /** 最长停顿（秒） */
  longestPauseSec: number
}

const DEFAULT_PAUSE_MS = 300
const DEFAULT_LONG_PAUSE_MS = 1000

/**
 * 基于能量（RMS）帧的「交付指标」：
 * 说话占比、停顿次数、最长停顿。用于给口语自评提供客观参考，
 * 不试图替代发音评估（口音、重音、语调仍需人工或音频模型）。
 */
export function analyzeFrames(
  frames: AudioFrame[],
  options: { threshold?: number; pauseMs?: number; longPauseMs?: number } = {},
): DeliveryMetrics {
  if (frames.length === 0) {
    return { durationSec: 0, speechRatio: 0, pauseCount: 0, longPauseCount: 0, longestPauseSec: 0 }
  }

  const frameMs = medianFrameMs(frames)
  const mean = frames.reduce((sum, frame) => sum + frame.rms, 0) / frames.length
  const threshold = options.threshold ?? Math.max(0.006, mean * 0.45)
  const pauseMs = options.pauseMs ?? DEFAULT_PAUSE_MS
  const longPauseMs = options.longPauseMs ?? DEFAULT_LONG_PAUSE_MS

  let voiced = 0
  let pauseCount = 0
  let longPauseCount = 0
  let longestPauseSec = 0
  let quietRun = 0

  for (const frame of frames) {
    if (frame.rms >= threshold) {
      voiced += 1
      quietRun = 0
      continue
    }
    quietRun += 1
    const quietMs = quietRun * frameMs
    if (quietMs >= pauseMs && quietMs - frameMs < pauseMs) pauseCount += 1
    if (quietMs >= longPauseMs && quietMs - frameMs < longPauseMs) longPauseCount += 1
    longestPauseSec = Math.max(longestPauseSec, quietMs / 1000)
  }

  const durationSec = frames.length * frameMs / 1000
  return {
    durationSec: round1(durationSec),
    speechRatio: Math.round((voiced / frames.length) * 100) / 100,
    pauseCount,
    longPauseCount,
    longestPauseSec: round1(longestPauseSec),
  }
}

/** 依据「发声时长」估算语速（词/分钟），避免把静音算进去。 */
export function wordsPerMinute(wordCount: number, speechSeconds: number): number | null {
  if (!Number.isFinite(wordCount) || wordCount <= 0) return null
  if (!Number.isFinite(speechSeconds) || speechSeconds <= 0) return null
  return Math.round(wordCount / (speechSeconds / 60))
}

function medianFrameMs(frames: AudioFrame[]): number {
  if (frames.length < 2) return 50
  const deltas: number[] = []
  for (let i = 1; i < frames.length; i += 1) {
    const delta = (frames[i].t - frames[i - 1].t) * 1000
    if (delta > 0) deltas.push(delta)
  }
  if (deltas.length === 0) return 50
  deltas.sort((a, b) => a - b)
  return deltas[Math.floor(deltas.length / 2)]
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}
