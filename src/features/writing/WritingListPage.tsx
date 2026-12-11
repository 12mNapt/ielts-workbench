import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { WRITING_PROMPTS } from '@/content/writing'
import { listDrafts, listEssays } from '@/lib/db/writing'
import type { Essay, WritingTask } from '@/lib/types'
import { formatDateTime } from '@/lib/format'

interface ListData {
  draftIds: Set<string>
  essays: Essay[]
}

async function loadList(): Promise<ListData> {
  const [drafts, essays] = await Promise.all([listDrafts(), listEssays(12)])
  return { draftIds: new Set(drafts.map((draft) => draft.promptId)), essays }
}

export function WritingListPage() {
  const [data, setData] = useState<ListData | null>(null)

  const load = useCallback(async () => {
    setData(await loadList())
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="mx-auto max-w-5xl px-10 py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">写作</h1>
        <p className="mt-2 text-sm text-muted">
          计时写作 + 四维自评，按四项标准估算 Band；草稿自动保存在本地。
        </p>
      </header>

      <TaskSection
        task={2}
        prompts={WRITING_PROMPTS.filter((prompt) => prompt.task === 2)}
        draftIds={data?.draftIds ?? new Set()}
      />
      <TaskSection
        task={1}
        prompts={WRITING_PROMPTS.filter((prompt) => prompt.task === 1)}
        draftIds={data?.draftIds ?? new Set()}
      />

      <section className="mt-12">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-lg font-medium">历史作文</h2>
          <p className="text-xs text-muted">{data ? `共 ${data.essays.length} 篇（最近 12 篇）` : '载入中…'}</p>
        </div>

        {data && data.essays.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line bg-panel/60 px-8 py-10 text-center text-sm text-muted">
            还没有提交过作文。选一题开始，写满 30 个字符即可提交自评。
          </div>
        )}

        <div className="divide-y divide-line rounded-2xl border border-line bg-panel">
          {(data?.essays ?? []).map((essay) => (
            <Link
              key={essay.id}
              to="/writing/$essayId/review"
              params={{ essayId: essay.id }}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-paper/50"
            >
              <span className="rounded bg-paper px-1.5 py-0.5 text-[11px] text-muted">Task {essay.task}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-ink">{essay.promptTitle}</span>
              <span className="text-xs tabular-nums text-muted">{essay.wordCount} 词</span>
              <span className="text-xs text-muted">{formatDateTime(essay.submittedAt)}</span>
              <span className="rounded-lg bg-accent-soft px-2 py-1 text-[11px] tabular-nums text-accent">
                Band {essay.band.toFixed(1)}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <p className="mt-8 text-xs leading-relaxed text-muted/80">
        自评仅作结构练习参考，不等同官方评分。建议按「任务回应 / 连贯衔接 / 词汇资源 / 语法多样与准确」逐项打分，并对照提示检查是否覆盖题目要求。
      </p>
    </div>
  )
}

function TaskSection({
  task,
  prompts,
  draftIds,
}: {
  task: WritingTask
  prompts: typeof WRITING_PROMPTS
  draftIds: Set<string>
}) {
  return (
    <section className="mb-10">
      <h2 className="mb-4 text-lg font-medium">
        Task {task}
        <span className="ml-2 text-xs font-normal text-muted">
          {task === 2 ? '议论文 · 250 词以上 · 建议 40 分钟' : '图表/流程描述 · 150 词以上 · 建议 20 分钟'}
        </span>
      </h2>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {prompts.map((prompt) => (
          <Link
            key={prompt.id}
            to="/writing/$promptId"
            params={{ promptId: prompt.id }}
            className="flex flex-col justify-between rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-accent/50"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-medium leading-snug">{prompt.title}</h3>
                {draftIds.has(prompt.id) && (
                  <span className="shrink-0 rounded bg-warn-soft px-1.5 py-0.5 text-[11px] text-warn">有草稿</span>
                )}
              </div>
              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted">{prompt.prompt}</p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11px] text-muted">
              <span>
                最少 {prompt.minWords} 词 · 建议 {prompt.recommendedMinutes} 分钟
              </span>
              <span className="text-accent">{draftIds.has(prompt.id) ? '继续写 →' : '开始写 →'}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
