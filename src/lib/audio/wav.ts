import { analyzeFrames, type AudioFrame, type DeliveryMetrics } from './metrics'

export interface AnalyzedDelivery {
  durationSec: number
  metrics: DeliveryMetrics
  /** 16-bit 单声道 WAV 的 base64，用于可选音频模型 */
  wavBase64: string
  sampleRate: number
}

/**
 * 把 MediaRecorder 录到的 blob 解码成 PCM，同时算出交付指标与 WAV base64。
 * 只在浏览器里运行（需要 AudioContext）。
 */
export async function analyzeRecording(blob: Blob): Promise<AnalyzedDelivery> {
  const { pcm, sampleRate } = await decodeAudioBlob(blob)
  const frames = computeFrames(pcm, sampleRate)
  const metrics = analyzeFrames(frames)
  const wav = encodeWav(pcm, sampleRate)
  return {
    durationSec: metrics.durationSec,
    metrics: { ...metrics, durationSec: Math.round((pcm.length / sampleRate) * 10) / 10 },
    wavBase64: toBase64(wav),
    sampleRate,
  }
}

export async function decodeAudioBlob(blob: Blob): Promise<{ pcm: Float32Array; sampleRate: number }> {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) throw new Error('当前浏览器不支持 WebAudio，无法分析录音')
  const context = new Ctx()
  try {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer())
    // 混成单声道
    const pcm = new Float32Array(buffer.length)
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const data = buffer.getChannelData(channel)
      for (let i = 0; i < data.length; i += 1) pcm[i] += data[i] / buffer.numberOfChannels
    }
    return { pcm, sampleRate: buffer.sampleRate }
  } finally {
    void context.close().catch(() => undefined)
  }
}

/** 每 windowMs 一帧 RMS，供 analyzeFrames 使用。 */
export function computeFrames(pcm: Float32Array, sampleRate: number, windowMs = 50): AudioFrame[] {
  const windowSize = Math.max(1, Math.round((sampleRate * windowMs) / 1000))
  const frames: AudioFrame[] = []
  for (let offset = 0; offset < pcm.length; offset += windowSize) {
    let sum = 0
    const end = Math.min(offset + windowSize, pcm.length)
    for (let i = offset; i < end; i += 1) sum += pcm[i] * pcm[i]
    const rms = Math.sqrt(sum / (end - offset))
    frames.push({ t: offset / sampleRate, rms })
  }
  return frames
}

/** 单声道 16-bit PCM → 标准 44 字节头 WAV。 */
export function encodeWav(pcm: Float32Array, sampleRate: number): Uint8Array {
  const byteRate = sampleRate * 2
  const dataSize = pcm.length * 2
  const bytes = new Uint8Array(44 + dataSize)
  const view = new DataView(bytes.buffer)

  writeAscii(bytes, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(bytes, 8, 'WAVE')
  writeAscii(bytes, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeAscii(bytes, 36, 'data')
  view.setUint32(40, dataSize, true)

  let offset = 44
  for (let i = 0; i < pcm.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, pcm[i]))
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    offset += 2
  }
  return bytes
}

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk))
  }
  return btoa(binary)
}

function writeAscii(bytes: Uint8Array, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) bytes[offset + i] = text.charCodeAt(i)
}
