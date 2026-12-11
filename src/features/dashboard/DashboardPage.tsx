import { Link } from '@tanstack/react-router'
import { Icon } from '@/app/icons'
import { useAsync } from '@/lib/useAsync'
import {
  ensureSeeded,
  getOverview,
  listRecentAttempts,
  type Overview,
  type RecentAttempt,
} from '@/lib/db/repository'
import { formatBand } from '@/lib/scoring/bands'
import { formatDateTime, formatPercent } from '@/lib/format'
import { getVocabStats, type VocabStats } from '@/lib/db/vocab'
import { countEssays } from '@/lib/db/writing'
import { countSpeakingSessions } from '@/lib/db/speaking'
import { getStudyReport } from '@/lib/db/report'
import type { StudyReport } from '@/lib/report'

interface DashboardData {
  overview: Overview
  recent: RecentAttempt[]
  vocab: VocabStats
  essays: number
  speaking: number
  report: StudyReport
}

async function loadDashboard(): Promise<DashboardData> {
  await ensureSeeded()
  const [overview, recent, vocab, essays, speaking, report] = await Promise.all([
    getOverview(),
    listRecentAttempts(5),
    getVocabStats(),
    countEssays(),
    countSpeakingSessions(),
    getStudyReport(),
  ])
  return { overview, recent, vocab, essays, speaking, report }
}

export function DashboardPage() {
  const { data, loading, error } = useAsync(loadDashboard, [])

  const today = new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date())

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      <header className="mb-8 flex items-end justify-between gap-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">{today}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">今天从一篇练习开始</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
            限时做完、立刻判分、把每一道错题记下来。这个工作台只做一件事：让练习留下证据。
          </p>
        </div>
        <Link
          to="/reading"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent/90"
        >
          开始练习 <span aria-hidden="true">→</span>
        </Link>
      </header>

      {loading && <p className="text-sm text-muted">正在读取本地数据…</p>}
      {error ? (
        <p className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
          本地数据库读取失败：{String(error)}
        </p>
      ) : null}

      {data && (
        <>
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="累计练习" value={`${data.overview.totalAttempts}`} hint="篇" />
            <Stat
              label="平均正确率"
              value={data.overview.avgAccuracy ? formatPercent(data.overview.avgAccuracy) : '—'}
              hint="所有场次合计"
            />
            <Stat
              label="最好 Band"
              value={data.overview.bestBand ? formatBand(data.overview.bestBand) : '—'}
              hint="阅读 · 听力"
            />
            <Stat
              label="待攻克错题"
              value={`${data.overview.unmasteredErrors}`}
              hint="标记「已攻克」后减少"
            />
          </section>

          <section className="mt-10">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-sm font-medium tracking-wide text-ink">最近练习</h2>
              {data.recent.length > 0 && (
                <Link to="/errors" className="text-xs text-muted hover:text-accent">
                  看错题本 →
                </Link>
              )}
            </div>

            {data.recent.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-panel/60 px-8 py-12 text-center">
                <p className="text-sm text-muted">还没有练习记录。</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Link
                    to="/reading"
                    className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    <Icon name="book" size={16} /> 做一篇阅读
                  </Link>
                  <Link
                    to="/listening"
                    className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    <Icon name="headphones" size={16} /> 做一套听力
                  </Link>
                </div>
              </div>
            ) : (
              <ul className="overflow-hidden rounded-2xl border border-line bg-panel">
                {data.recent.map((attempt) => (
                  <li key={attempt.attempt.id}>
                    <RecentRow {...attempt} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-10">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-sm font-medium tracking-wide text-ink">学习报告</h2>
              <Link to="/errors" className="text-xs text-muted hover:text-accent">
                看错题本 →
              </Link>
            </div>
            <StudyReportSection report={data.report} />
          </section>

          <section className="mt-10">
            <h2 className="mb-3 text-sm font-medium tracking-wide text-ink">其他模块</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <ModuleCard
                to="/vocab"
                icon="spark"
                title="词汇"
                value={`${data.vocab.due} 待复习`}
                hint={`${data.vocab.newCount} 个新词待学 · 共 ${data.vocab.total} 词`}
                cta="开始复习"
              />
              <ModuleCard
                to="/writing"
                icon="pen"
                title="写作"
                value={data.essays > 0 ? `已提交 ${data.essays} 篇` : '还没有作文'}
                hint="6 道内置题目 · 计时写作 + 四维自评"
                cta="去写作"
              />
              <ModuleCard
                to="/speaking"
                icon="mic"
                title="口语"
                value={data.speaking > 0 ? `已练 ${data.speaking} 次` : '还没有练习'}
                hint="16 个话题 · Part 1/2/3 计时与录音"
                cta="去练习"
              />
            </div>
          </section>
        </>
      )}
    </div>
  )
}

function RecentRow({ attempt, testTitle }: RecentAttempt) {
  const params = { testId: attempt.testId, attemptId: attempt.id }
  const className =
    'flex items-center gap-4 border-b border-line px-5 py-4 transition-colors last:border-b-0 hover:bg-paper'
  const content = (
    <>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-paper text-muted">
        <Icon name={attempt.subject === 'listening' ? 'headphones' : 'book'} size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{testTitle}</p>
        <p className="mt-1 flex items-center gap-2 text-xs text-muted">
          <span>{attempt.subject === 'listening' ? '听力' : '阅读'}</span>
          <span aria-hidden="true">·</span>
          <span>{formatDateTime(attempt.submittedAt)}</span>
        </p>
      </div>
      <div className="text-right">
        <p className="text-sm tabular-nums text-ink">
          {attempt.rawScore} / {attempt.total}
        </p>
        <p className="mt-1 text-xs tabular-nums text-muted">Band {formatBand(attempt.band)}</p>
      </div>
      <span className="text-muted" aria-hidden="true">
        →
      </span>
    </>
  )

  return attempt.subject === 'listening' ? (
    <Link to="/listening/$testId/review/$attemptId" params={params} className={className}>
      {content}
    </Link>
  ) : (
    <Link to="/reading/$testId/review/$attemptId" params={params} className={className}>
      {content}
    </Link>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-muted/80">{hint}</p>
    </div>
  )
}

function ModuleCard({
  to,
  icon,
  title,
  value,
  hint,
  cta,
}: {
  to: '/vocab' | '/writing' | '/speaking'
  icon: 'spark' | 'pen' | 'mic'
  title: string
  value: string
  hint: string
  cta: string
}) {
  return (
    <Link
      to={to}
      className="group flex flex-col justify-between rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-accent/50"
    >
      <div>
        <div className="flex items-center gap-2 text-muted">
          <Icon name={icon} size={16} />
          <span className="text-xs tracking-wide">{title}</span>
        </div>
        <p className="mt-3 text-lg font-medium text-ink">{value}</p>
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{hint}</p>
      </div>
      <p className="mt-4 border-t border-line pt-3 text-xs text-accent">
        {cta} <span aria-hidden="true">→</span>
      </p>
    </Link>
  )
}

function StudyReportSection({ report }: { report: StudyReport }) {
  const maxAttempts = Math.max(1, ...report.days.map((day) => day.attempts))

  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <div className="rounded-2xl border border-line bg-panel p-5">
        <div className="flex items-baseline justify-between">
          <p className="text-xs text-muted">近 7 天练习</p>
          <p className="text-xs tabular-nums text-muted">
            {report.totals.attempts} 次 · {report.totals.questions} 题
          </p>
        </div>
        <div className="mt-4 flex h-28 items-end gap-2">
          {report.days.map((day) => {
            const height = day.attempts === 0 ? 4 : Math.max(10, Math.round((day.attempts / maxAttempts) * 100))
            return (
              <div key={day.key} className="group flex flex-1 flex-col items-center gap-2">
                <div
                  className="flex h-20 w-full items-end"
                  title={`${day.label} · ${day.attempts} 次练习 · ${day.questions} 题`}
                >
                  <div
                    className={[
                      'w-full rounded-t-md transition-colors',
                      day.attempts > 0 ? 'bg-accent/30 group-hover:bg-accent' : 'bg-line',
                    ].join(' ')}
                    style={{ height: `${height}%` }}
                  />
                </div>
                <span className="text-[10px] text-muted">{day.label}</span>
              </div>
            )
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span>阅读 {report.modules.reading} 篇</span>
          <span>听力 {report.modules.listening} 套</span>
          <span>词汇复习 {report.modules.vocabReviews} 次</span>
          <span>写作 {report.modules.essays} 篇</span>
          <span>口语 {report.modules.speaking} 次</span>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-5">
        <p className="text-xs text-muted">下一步建议</p>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink/80">
          {report.advice.map((item) => (
            <li key={item} className="flex gap-2">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
        {report.errorReasons.length > 0 && (
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-xs text-muted">错因分布</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {report.errorReasons.map((item) => (
                <span key={item.reason} className="rounded bg-paper px-2 py-1 text-[11px] text-muted">
                  {item.label} {item.count}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
