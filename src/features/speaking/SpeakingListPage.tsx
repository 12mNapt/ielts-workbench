import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { speakingTopicsByPart } from '@/content/speaking'
import { listSpeakingSessions } from '@/lib/db/speaking'
import { SPEAKING_CRITERIA, SPEAKING_PART_LABELS, type SpeakingSession, type SpeakingTopic } from '@/lib/types'
import { formatDateTime, formatDuration } from '@/lib/format'

interface Section {
  key: 'part1' | 'part2' | 'part3'
  title: string
  subtitle: string
  topics: SpeakingTopic[]
}

const SECTIONS: Section[] = [
  { key: 'part1', title: 'Part 1 · 日常问答', subtitle: '4–5 分钟，先给结论再补细节', topics: speakingTopicsByPart().part1 },
  { key: 'part2', title: 'Part 2 · 个人陈述', subtitle: '1 分钟准备 + 2 分钟作答', topics: speakingTopicsByPart().part2 },
  { key: 'part3', title: 'Part 3 · 深入讨论', subtitle: '观点 + 理由 + 例子，允许有条件判断', topics: speakingTopicsByPart().part3 },
]

export function SpeakingListPage() {
  const [sessions, setSessions] = useState<SpeakingSession[] | null>(null)

  const load = useCallback(async () => {
    setSessions(await listSpeakingSessions(20))
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">口语</h1>
        <p className="mt-2 text-sm text-muted">
          按 Part 1 / 2 / 3 分组练习，自带计时与可选录音（仅本页回放）；练习后按四项标准自评。
        </p>
      </header>

      {SECTIONS.map((section) => (
        <section key={section.key} className="mb-9">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-medium">{section.title}</h2>
            <p className="text-xs text-muted">{section.subtitle}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {section.topics.map((topic) => (
              <Link
                key={topic.id}
                to="/speaking/$topicId"
                params={{ topicId: topic.id }}
                className="group rounded-2xl border border-line bg-panel px-5 py-4 transition-colors hover:border-accent/50"
              >
                <p className="text-sm font-medium leading-snug text-ink">{topic.title}</p>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
                  {topic.cueCard ? topic.cueCard.topic : topic.intro}
                </p>
                <p className="mt-3 text-[11px] text-muted">
                  {topic.cueCard ? '准备 60s · 作答 120s' : `${topic.questions.length} 问 · 2–3 句/问`}
                  <span className="ml-2 text-accent opacity-0 transition-opacity group-hover:opacity-100">开始 →</span>
                </p>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-medium">练习记录</h2>
          <p className="text-xs text-muted">{sessions ? `最近 ${sessions.length} 次` : '载入中…'}</p>
        </div>

        {sessions && sessions.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line bg-panel/60 px-8 py-10 text-center text-sm text-muted">
            还没有练习记录。选一个话题开始，作答后评分并保存。
          </div>
        )}

        <div className="space-y-2">
          {(sessions ?? []).map((session) => (
            <details key={session.id} className="rounded-2xl border border-line bg-panel px-5 py-4">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="rounded bg-paper px-1.5 py-0.5 text-[11px] text-muted">
                  {SPEAKING_PART_LABELS[session.part]}
                </span>
                <span className="min-w-0 flex-1 truncate text-ink">{session.title}</span>
                <span className="text-xs text-muted">{formatDuration(session.durationSec)}</span>
                <span className="text-xs text-muted">{formatDateTime(session.createdAt)}</span>
                <span className="rounded-lg bg-accent-soft px-2 py-1 text-[11px] tabular-nums text-accent">
                  Band {session.band.toFixed(1)}
                </span>
                {session.aiFeedback && (
                  <span className="rounded-lg bg-ink/5 px-2 py-1 text-[11px] tabular-nums text-muted">
                    AI {session.aiFeedback.overall.toFixed(1)}
                  </span>
                )}
              </summary>
              <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-line pt-3 text-xs text-muted md:grid-cols-4">
                {SPEAKING_CRITERIA.map((criterion) => (
                  <p key={criterion.key}>
                    {criterion.label}：<span className="tabular-nums text-ink">{session.ratings[criterion.key]}</span>
                  </p>
                ))}
              </div>
              {session.aiFeedback && (
                <div className="mt-3 rounded-xl bg-paper/60 px-3 py-2 text-xs leading-relaxed">
                  <p className="text-muted">
                    AI 内容评分：流利 <span className="text-ink">{session.aiFeedback.criteria.fluency.toFixed(1)}</span> · 词汇{' '}
                    <span className="text-ink">{session.aiFeedback.criteria.lexis.toFixed(1)}</span> · 语法{' '}
                    <span className="text-ink">{session.aiFeedback.criteria.grammar.toFixed(1)}</span> · 发音{' '}
                    <span className="text-ink">
                      {session.aiFeedback.criteria.pronunciation !== null
                        ? session.aiFeedback.criteria.pronunciation.toFixed(1)
                        : `未评估（自评 ${session.ratings.pronunciation}）`}
                    </span>
                  </p>
                  {session.aiFeedback.summary && <p className="mt-1 text-ink/80">{session.aiFeedback.summary}</p>}
                </div>
              )}
              {session.transcript && (
                <details className="mt-2 rounded-xl bg-paper/60 px-3 py-2 text-xs text-muted">
                  <summary className="cursor-pointer">作答转写</summary>
                  <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink/80">{session.transcript}</p>
                </details>
              )}
              {session.note && <p className="mt-2 rounded-lg bg-paper/60 px-3 py-2 text-xs text-ink/80">{session.note}</p>}
            </details>
          ))}
        </div>
      </section>

      <p className="mt-8 text-xs leading-relaxed text-muted/80">
        录音只存在于当前页面内存中，刷新即失效；评分与笔记保存在浏览器本地（IndexedDB），不会上传。
      </p>
    </div>
  )
}
