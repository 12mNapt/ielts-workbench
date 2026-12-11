import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Icon } from '@/app/icons'
import { useAsync } from '@/lib/useAsync'
import { QuestionCard } from '@/features/practice/QuestionCard'
import {
  ensureSeeded,
  getListeningQuestions,
  getListeningTest,
  submitPractice,
} from '@/lib/db/repository'
import { QUESTION_TYPE_LABELS, type ListeningTest, type Question } from '@/lib/types'
import { formatDuration } from '@/lib/format'
import { unansweredCount } from '@/lib/scoring/score'

interface PracticeData {
  test: ListeningTest
  questions: Question[]
}

async function loadPractice(testId: string): Promise<PracticeData> {
  await ensureSeeded()
  const [test, questions] = await Promise.all([getListeningTest(testId), getListeningQuestions(testId)])
  if (!test) throw new Error('听力套题不存在')
  return { test, questions }
}

const RATES = [0.85, 1, 1.15] as const

export function ListeningPracticePage() {
  const { testId } = useParams({ from: '/listening/$testId' })
  const navigate = useNavigate()
  const { data, loading, error } = useAsync(() => loadPractice(testId), [testId])

  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [remaining, setRemaining] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)

  /* ------------------------------------------------------------ TTS 状态 */
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [rate, setRate] = useState<number>(1)
  const [showTranscript, setShowTranscript] = useState(false)
  const [ttsSupported] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
  )

  const speakingRef = useRef<number | null>(null)
  const playingRef = useRef(false)
  const pausedRef = useRef(false)
  const rateRef = useRef(rate)
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null)

  const startedAtRef = useRef(Date.now())
  const submittingRef = useRef(false)
  const spentRef = useRef<{ id: string | null; at: number }>({ id: null, at: Date.now() })
  const spentAccRef = useRef<Record<string, number>>({})

  const questions = data?.questions ?? []
  const lines = data?.test.audio.transcript ?? []
  const isTts = Boolean(data?.test.audio.src.startsWith('tts:'))
  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim()).length

  function stopAudio() {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    playingRef.current = false
    pausedRef.current = false
    speakingRef.current = null
    setSpeakingIndex(null)
    setPaused(false)
  }

  function speakFrom(index: number) {
    if (!('speechSynthesis' in window)) return
    const line = lines[index]
    if (!line) {
      stopAudio()
      return
    }
    const synth = window.speechSynthesis
    synth.cancel()

    playingRef.current = true
    pausedRef.current = false
    speakingRef.current = index
    setSpeakingIndex(index)
    setPaused(false)

    const utterance = new SpeechSynthesisUtterance(line.text)
    utterance.lang = 'en-GB'
    utterance.rate = rateRef.current
    if (voiceRef.current) utterance.voice = voiceRef.current
    utterance.onend = () => {
      if (!playingRef.current || pausedRef.current) return
      const next = (speakingRef.current ?? index) + 1
      if (next < lines.length) speakFrom(next)
      else stopAudio()
    }
    utterance.onerror = () => stopAudio()
    synth.speak(utterance)
  }

  function togglePlay() {
    if (!('speechSynthesis' in window)) return
    const synth = window.speechSynthesis
    if (speakingIndex !== null && playingRef.current) {
      if (pausedRef.current) {
        synth.resume()
        pausedRef.current = false
        setPaused(false)
      } else {
        synth.pause()
        pausedRef.current = true
        setPaused(true)
      }
      return
    }
    speakFrom(0)
  }

  function changeRate(next: number) {
    setRate(next)
    rateRef.current = next
    if (playingRef.current && speakingRef.current !== null) speakFrom(speakingRef.current)
  }

  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices()
      voiceRef.current =
        voices.find((voice) => /en[-_]GB/i.test(voice.lang)) ??
        voices.find((voice) => /^en/i.test(voice.lang)) ??
        null
    }
    pickVoice()
    window.speechSynthesis.addEventListener('voiceschanged', pickVoice)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', pickVoice)
      window.speechSynthesis.cancel()
    }
  }, [])

  // 倒计时
  useEffect(() => {
    if (data) setRemaining(data.test.durationSec)
  }, [data])

  useEffect(() => {
    if (remaining === null) return
    if (remaining <= 0) {
      void handleSubmit(true)
      return
    }
    const timer = window.setTimeout(() => setRemaining((r) => (r ?? 1) - 1), 1000)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining])

  useEffect(() => () => stopAudio(), [])

  function flushSpent(): Record<string, number> {
    const now = Date.now()
    const { id, at } = spentRef.current
    if (id) spentAccRef.current[id] = (spentAccRef.current[id] ?? 0) + (now - at)
    spentRef.current = { id: null, at: now }
    return spentAccRef.current
  }

  function touchQuestion(questionId: string) {
    const now = Date.now()
    const { id, at } = spentRef.current
    if (id) spentAccRef.current[id] = (spentAccRef.current[id] ?? 0) + (now - at)
    spentRef.current = { id: questionId, at: now }
  }

  async function handleSubmit(auto = false) {
    if (!data || submittingRef.current) return
    const unanswered = unansweredCount(data.questions, answers)
    if (!auto && unanswered > 0 && !window.confirm(`还有 ${unanswered} 题没有作答，确定提交吗？`)) {
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    stopAudio()
    const timeSpent = flushSpent()

    try {
      const attempt = await submitPractice({
        test: data.test,
        questions: data.questions,
        values: answers,
        timeSpent,
        startedAt: startedAtRef.current,
      })
      navigate({
        to: '/listening/$testId/review/$attemptId',
        params: { testId: data.test.id, attemptId: attempt.id },
        replace: true,
      })
    } catch (err) {
      submittingRef.current = false
      setSubmitting(false)
      window.alert(`提交失败：${String(err)}`)
    }
  }

  const groups = useMemo(() => {
    const out: { type: Question['type']; items: { question: Question; index: number }[] }[] = []
    questions.forEach((question, index) => {
      const last = out[out.length - 1]
      if (last && last.type === question.type) last.items.push({ question, index })
      else out.push({ type: question.type, items: [{ question, index }] })
    })
    return out
  }, [questions])

  if (loading) {
    return <div className="grid h-screen place-items-center text-sm text-muted">正在载入听力…</div>
  }

  if (error || !data) {
    return (
      <div className="grid h-screen place-items-center">
        <div className="text-center">
          <p className="text-sm text-muted">{String(error ?? '听力套题不存在')}</p>
          <Link
            to="/listening"
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 text-sm text-ink hover:border-accent hover:text-accent"
          >
            <Icon name="arrow-left" size={16} /> 返回题库
          </Link>
        </div>
      </div>
    )
  }

  const dirty = Object.values(answers).some((value) => value.trim())
  const lowTime = remaining !== null && remaining <= 2 * 60
  const currentLine = speakingIndex !== null ? lines[speakingIndex] : undefined

  return (
    <div className="flex h-screen flex-col bg-paper">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-panel px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/listening"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-paper hover:text-ink"
            aria-label="返回题库"
            onClick={(event) => {
              if (dirty && !window.confirm('退出后本次作答不会保存，确定离开吗？')) {
                event.preventDefault()
              }
            }}
          >
            <Icon name="arrow-left" size={18} />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{data.test.title}</p>
            <p className="text-[11px] text-muted">听力 · 练习模式</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4">
          <span className="hidden text-xs tabular-nums text-muted sm:inline">
            已答 {answeredCount} / {questions.length}
          </span>
          <span
            className={[
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm tabular-nums',
              lowTime ? 'bg-warn-soft text-warn' : 'bg-paper text-ink',
            ].join(' ')}
          >
            <Icon name="clock" size={15} />
            {remaining === null ? '--:--' : formatDuration(remaining)}
          </span>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSubmit(false)}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:opacity-60"
          >
            {submitting ? '提交中…' : '提交'}
          </button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px]">
        <section className="min-h-0 overflow-y-auto scroll-thin border-r border-line bg-panel px-8 py-8 lg:px-12">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Listening Audio</p>
          <h1 className="mt-2 text-2xl font-semibold leading-snug tracking-tight text-ink">
            {data.test.title}
          </h1>
          {data.test.subtitle && <p className="mt-1 text-sm text-muted">{data.test.subtitle}</p>}

          <div className="mt-6 rounded-2xl border border-line bg-paper/60 p-5">
            {isTts ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted">
                    {ttsSupported ? '浏览器合成语音 · 英式发音' : '当前浏览器不支持语音合成，可展开原文练习'}
                  </p>
                  <div className="flex items-center gap-1 rounded-lg border border-line bg-panel p-0.5">
                    {RATES.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => changeRate(value)}
                        className={[
                          'rounded-md px-2 py-1 text-[11px] tabular-nums transition-colors',
                          rate === value ? 'bg-ink text-white' : 'text-muted hover:text-ink',
                        ].join(' ')}
                      >
                        {value}×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (speakingIndex !== null) speakFrom(Math.max(0, speakingIndex - 1))
                    }}
                    disabled={speakingIndex === null || speakingIndex === 0}
                    className="grid size-9 place-items-center rounded-lg border border-line bg-panel text-muted transition-colors hover:text-ink disabled:opacity-40"
                    aria-label="上一句"
                  >
                    <Icon name="arrow-left" size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    disabled={!ttsSupported || lines.length === 0}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-xs font-medium text-white transition-colors hover:bg-accent/90 disabled:opacity-50"
                  >
                    <Icon name={paused || speakingIndex === null ? 'headphones' : 'clock'} size={15} />
                    {paused ? '继续' : speakingIndex === null ? '播放' : '暂停'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (speakingIndex !== null && lines.length > 0) {
                        speakFrom(Math.min(lines.length - 1, speakingIndex + 1))
                      }
                    }}
                    disabled={speakingIndex === null || speakingIndex >= lines.length - 1}
                    className="grid size-9 place-items-center rounded-lg border border-line bg-panel text-muted transition-colors hover:text-ink disabled:opacity-40"
                    aria-label="下一句"
                  >
                    <span className="rotate-180">
                      <Icon name="arrow-left" size={16} />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={stopAudio}
                    disabled={speakingIndex === null}
                    className="rounded-lg border border-line bg-panel px-3 py-2 text-[11px] text-muted transition-colors hover:text-ink disabled:opacity-40"
                  >
                    停止
                  </button>
                  <span className="ml-auto text-[11px] tabular-nums text-muted">
                    {speakingIndex === null ? `共 ${lines.length} 句` : `${speakingIndex + 1} / ${lines.length}`}
                  </span>
                </div>

                <div className="mt-4 min-h-[84px] rounded-xl bg-panel px-4 py-3">
                  {currentLine ? (
                    <>
                      {currentLine.speaker && (
                        <p className="text-[10px] uppercase tracking-wide text-muted">
                          {currentLine.speaker}
                        </p>
                      )}
                      <p className="mt-1 text-[15px] leading-relaxed text-ink">{currentLine.text}</p>
                    </>
                  ) : (
                    <p className="text-sm leading-relaxed text-muted/80">
                      点击「播放」开始听力。建议先完整听一遍，再逐句精听。
                    </p>
                  )}
                </div>

                <div className="mt-3 h-1 overflow-hidden rounded-full bg-line/70">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{
                      width: `${speakingIndex === null ? 0 : ((speakingIndex + 1) / lines.length) * 100}%`,
                    }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowTranscript((value) => !value)}
                  className="mt-4 text-[11px] text-muted underline-offset-4 transition-colors hover:text-accent hover:underline"
                >
                  {showTranscript ? '收起听力原文' : '展开听力原文 · 精听'}
                </button>

                {showTranscript && (
                  <ul className="mt-3 space-y-1">
                    {lines.map((line, index) => (
                      <li key={index}>
                        <button
                          type="button"
                          onClick={() => speakFrom(index)}
                          className={[
                            'w-full rounded-lg px-3 py-2 text-left text-[13px] leading-relaxed transition-colors',
                            speakingIndex === index
                              ? 'bg-accent-soft text-ink'
                              : 'text-muted hover:bg-paper hover:text-ink',
                          ].join(' ')}
                        >
                          <span className="mr-2 text-[10px] tabular-nums text-muted/70">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          {line.speaker && (
                            <span className="mr-1.5 text-[10px] uppercase text-muted/80">
                              {line.speaker}
                            </span>
                          )}
                          {line.text}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <audio controls src={data.test.audio.src} className="w-full">
                你的浏览器不支持 audio 元素。
              </audio>
            )}
          </div>

          <p className="mt-4 text-[11px] leading-relaxed text-muted/70">
            考试中录音只播放一遍。练习时可以先做题，再展开原文逐句核对；原文里的标号对应复盘页的「第 N 句」。
          </p>
        </section>

        <aside className="min-h-0 overflow-y-auto scroll-thin px-5 py-5">
          <div className="space-y-5">
            {groups.map((group) => (
              <div key={`${group.type}-${group.items[0].index}`}>
                <p className="mb-2 text-[11px] font-medium tracking-wide text-muted">
                  第 {group.items[0].index + 1}–{group.items[group.items.length - 1].index + 1} 题 ·{' '}
                  {QUESTION_TYPE_LABELS[group.type]}
                </p>
                <div className="space-y-3">
                  {group.items.map(({ question, index }) => (
                    <QuestionCard
                      key={question.id}
                      question={question}
                      number={index + 1}
                      value={answers[question.id] ?? ''}
                      onChange={(value) => {
                        touchQuestion(question.id)
                        setAnswers((prev) => ({ ...prev, [question.id]: value }))
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-xl border border-dashed border-line px-4 py-3 text-[11px] leading-relaxed text-muted">
            时间到会自动提交。作答只保存在本机浏览器里，刷新页面本次作答会丢失。
          </div>
        </aside>
      </div>
    </div>
  )
}
