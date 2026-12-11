import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { findSpeakingTopic } from '@/content/speaking'
import { saveSpeakingSession } from '@/lib/db/speaking'
import { BAND_STEPS, speakingBand } from '@/lib/assessment/band'
import { SPEAKING_CRITERIA, SPEAKING_PART_LABELS, type SpeakingRatings } from '@/lib/types'
import { formatDuration } from '@/lib/format'

type Phase = 'idle' | 'prep' | 'speaking' | 'done'

const DEFAULT_RATINGS: SpeakingRatings = { fluency: 6, lexis: 6, grammar: 6, pronunciation: 6 }

export function SpeakingPracticePage() {
  const navigate = useNavigate()
  const { topicId } = useParams({ from: '/speaking/$topicId' })
  const topic = findSpeakingTopic(topicId)

  const [phase, setPhase] = useState<Phase>('idle')
  const [prepLeft, setPrepLeft] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [ratings, setRatings] = useState<SpeakingRatings>(DEFAULT_RATINGS)
  const [note, setNote] = useState('')
  const [recordEnabled, setRecordEnabled] = useState(true)
  const [micError, setMicError] = useState<string | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const audioUrlRef = useRef<string | null>(null)

  const part2 = topic?.cueCard
  const totalPrep = part2?.prepSec ?? 0
  const totalSpeak = part2?.speakSec ?? 0
  const band = useMemo(() => speakingBand(ratings), [ratings])

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
    recorderRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const startRecording = useCallback(async () => {
    if (!recordEnabled) return
    try {
      setMicError(null)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      const recorder = new MediaRecorder(stream)
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
        const url = URL.createObjectURL(blob)
        audioUrlRef.current = url
        setAudioUrl(url)
      }
      recorder.start()
      recorderRef.current = recorder
    } catch (error) {
      setMicError(
        error instanceof Error && error.name === 'NotAllowedError'
          ? '没有麦克风权限，已跳过录音；练习与评分不受影响。'
          : `无法打开麦克风：${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }, [recordEnabled])

  /* 计时器：准备倒计时 + 作答计时 */
  useEffect(() => {
    if (phase !== 'prep' && phase !== 'speaking') return
    const timer = window.setInterval(() => {
      if (phase === 'prep') {
        setPrepLeft((value) => {
          if (value <= 1) {
            setPhase('speaking')
            return 0
          }
          return value - 1
        })
      } else {
        setElapsed((value) => value + 1)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phase])

  /* 作答时间到：自动结束 */
  useEffect(() => {
    if (phase === 'speaking' && part2 && totalSpeak > 0 && elapsed >= totalSpeak) {
      stopRecording()
      setPhase('done')
    }
  }, [elapsed, part2, phase, stopRecording, totalSpeak])

  /* 开始作答时开录音；组件卸载时清理 */
  useEffect(() => {
    if (phase === 'speaking' && recordEnabled) {
      void startRecording()
    }
    return () => {
      if (phase === 'speaking') stopRecording()
    }
  }, [phase, recordEnabled, startRecording, stopRecording])

  useEffect(() => {
    return () => {
      stopRecording()
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
    }
  }, [stopRecording])

  if (!topic) {
    return (
      <div className="mx-auto max-w-2xl px-10 py-16">
        <div className="rounded-2xl border border-warn/30 bg-warn-soft px-6 py-5 text-sm text-warn">
          没有找到这个口语话题。
          <Link to="/speaking" className="ml-2 underline">
            返回口语列表
          </Link>
        </div>
      </div>
    )
  }

  function begin() {
    setAudioUrl(null)
    setElapsed(0)
    setMicError(null)
    if (part2) {
      setPrepLeft(totalPrep)
      setPhase('prep')
    } else {
      setPhase('speaking')
    }
  }

  function finish() {
    stopRecording()
    setPhase('done')
  }

  const handleSave = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      await saveSpeakingSession({ topic, durationSec: elapsed, ratings, note })
      await navigate({ to: '/speaking' })
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error))
      setSaving(false)
    }
  }

  const running = phase === 'prep' || phase === 'speaking'

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      <header className="mb-6 flex items-center justify-between text-xs text-muted">
        <Link to="/speaking" className="hover:text-ink">
          ← 口语
        </Link>
        <span>
          {SPEAKING_PART_LABELS[topic.part]} · {topic.title}
        </span>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_1fr]">
        <section className="rounded-3xl border border-line bg-panel px-7 py-6">
          <p className="text-xs tracking-[0.18em] text-muted">TOPIC</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{topic.title}</h1>
          <p className="mt-2 text-xs leading-relaxed text-muted">{topic.intro}</p>

          {topic.cueCard ? (
            <div className="mt-6 rounded-2xl border border-line bg-paper/60 px-5 py-5">
              <p className="text-sm font-medium text-ink">{topic.cueCard.topic}</p>
              <p className="mt-3 text-xs text-muted">You should say:</p>
              <ul className="mt-2 space-y-1.5 text-sm text-ink/85">
                {topic.cueCard.points.map((point) => (
                  <li key={point} className="flex gap-2">
                    <span className="text-accent">·</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[11px] text-muted">
                准备 {topic.cueCard.prepSec}s · 作答 {topic.cueCard.speakSec}s
              </p>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-line">
              {topic.questions.map((question) => (
                <li key={question} className="py-3 text-sm leading-relaxed text-ink/90">
                  {question}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <div className="rounded-3xl border border-line bg-panel px-6 py-6">
            <div className="flex items-baseline justify-between">
              <p className="text-xs tracking-[0.18em] text-muted">TIMER</p>
              <p className="text-[11px] text-muted">
                {phase === 'prep' && '准备中'}
                {phase === 'speaking' && '作答中'}
                {phase === 'done' && '已完成作答'}
                {phase === 'idle' && '未开始'}
              </p>
            </div>

            <p className="mt-3 text-4xl font-semibold tabular-nums text-ink">
              {phase === 'prep'
                ? `${Math.floor(prepLeft / 60)}:${String(prepLeft % 60).padStart(2, '0')}`
                : `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`}
            </p>
            {part2 && phase !== 'idle' && (
              <p className="mt-1 text-[11px] text-muted">
                准备 {totalPrep}s · 作答 {totalSpeak}s，超时自动结束
              </p>
            )}

            <div className="mt-5 flex gap-2">
              {phase === 'idle' && (
                <button
                  type="button"
                  onClick={begin}
                  className="flex-1 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent"
                >
                  {part2 ? '开始准备' : '开始作答'}
                </button>
              )}
              {running && (
                <button
                  type="button"
                  onClick={finish}
                  className="flex-1 rounded-xl border border-line px-4 py-2.5 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  结束作答
                </button>
              )}
              {phase === 'done' && (
                <button
                  type="button"
                  onClick={begin}
                  className="flex-1 rounded-xl border border-line px-4 py-2.5 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  再练一次
                </button>
              )}
            </div>

            <label className="mt-4 flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={recordEnabled}
                onChange={(event) => setRecordEnabled(event.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              录音仅在本页回放，不上传、不保存
            </label>

            {micError && (
              <p className="mt-3 rounded-lg bg-warn-soft px-3 py-2 text-[11px] leading-relaxed text-warn">{micError}</p>
            )}
            {audioUrl && (
              <div className="mt-4">
                <p className="mb-1 text-[11px] text-muted">回放本次录音</p>
                <audio src={audioUrl} controls className="w-full" />
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-line bg-panel px-6 py-6">
            <p className="text-xs tracking-[0.18em] text-muted">SELF-ASSESSMENT</p>
            <p className="mt-1 text-[11px] text-muted">对照评分标准给四项打分，保存后可在列表回看。</p>

            <div className="mt-4 space-y-3">
              {SPEAKING_CRITERIA.map((criterion) => (
                <div key={criterion.key}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">{criterion.label}</span>
                    <span className="tabular-nums text-accent">{ratings[criterion.key]}</span>
                  </div>
                  <input
                    type="range"
                    min={BAND_STEPS[1]}
                    max={BAND_STEPS[BAND_STEPS.length - 1]}
                    step={1}
                    value={ratings[criterion.key]}
                    onChange={(event) =>
                      setRatings((prev) => ({ ...prev, [criterion.key]: Number(event.target.value) }))
                    }
                    className="mt-1.5 w-full accent-[var(--color-accent)]"
                  />
                  <p className="text-[11px] text-muted">{criterion.hint}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
              <span className="text-xs text-muted">估算 Band</span>
              <span className="text-xl font-semibold tabular-nums text-ink">{band.toFixed(1)}</span>
            </div>

            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="记录卡壳的地方、想换的表达（可选）"
              rows={3}
              className="mt-4 w-full resize-y rounded-xl border border-line bg-paper/40 px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted/50 focus:border-accent"
            />

            {saveError && <p className="mt-2 text-xs text-warn">保存失败：{saveError}</p>}

            <button
              type="button"
              disabled={saving || phase === 'idle'}
              onClick={() => void handleSave()}
              className="mt-4 w-full rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? '保存中…' : phase === 'idle' ? '先完成一次作答' : `保存本次练习 · Band ${band.toFixed(1)}`}
            </button>
            <p className="mt-2 text-center text-[11px] text-muted">本次用时 {formatDuration(elapsed)}</p>
          </div>
        </section>
      </div>
    </div>
  )
}
