import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/app/icons'
import { useAsync } from '@/lib/useAsync'
import {
  BUILTIN_PACK_ID,
  deletePack,
  ensureSeeded,
  exportBackup,
  exportPack,
  importBackup,
  importPack,
  listPacks,
  wipeAll,
  type PackSummary,
} from '@/lib/db/repository'
import { PackValidationError } from '@/lib/content/pack'
import { db } from '@/lib/db/schema'

function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB'
  const mb = bytes / 1024 / 1024
  return mb < 1 ? `${(bytes / 1024).toFixed(0)} KB` : `${mb.toFixed(2)} MB`
}

export function SettingsPage() {
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null)
  const [busy, setBusy] = useState<'export' | 'import' | 'reset' | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [packs, setPacks] = useState<PackSummary[]>([])
  const [packBusy, setPackBusy] = useState<string | null>(null)
  const packInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void listPacks()
      .then(setPacks)
      .catch(() => {})
  }, [])

  const pack = useAsync(async () => {
    await ensureSeeded()
    return db.packs.get(BUILTIN_PACK_ID)
  }, [])

  useEffect(() => {
    let alive = true
    navigator.storage
      ?.estimate?.()
      .then((estimate) => {
        if (alive) setUsage({ used: estimate.usage ?? 0, quota: estimate.quota ?? 0 })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  async function handleExport() {
    setBusy('export')
    setMessage(null)
    try {
      const payload = await exportBackup()
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `ielts-workbench-backup-${new Date().toISOString().slice(0, 10)}.json`
      anchor.click()
      URL.revokeObjectURL(url)
      setMessage(
        `已导出：${payload.counts.tests} 篇题、${payload.counts.attempts} 次练习、${payload.counts.errors} 道错题。`,
      )
    } catch (err) {
      setMessage(`导出失败：${String(err)}`)
    } finally {
      setBusy(null)
    }
  }

  async function handleImport(file: File) {
    setBusy('import')
    setMessage(null)
    try {
      const raw: unknown = JSON.parse(await file.text())
      const result = await importBackup(raw)
      setMessage(`导入成功：合并了 ${result.attempts} 次练习记录、${result.errors} 道错题。`)
    } catch (err) {
      setMessage(`导入失败：${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setBusy(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function handleReset() {
    const ok = window.confirm(
      '这会删除本机全部练习记录、错题和题库缓存，且无法恢复。\n\n建议先导出备份。确定继续吗？',
    )
    if (!ok) return

    setBusy('reset')
    try {
      await wipeAll()
      window.location.reload()
    } catch (err) {
      setBusy(null)
      setMessage(`清空失败：${String(err)}`)
    }
  }

  async function refreshPacks() {
    setPacks(await listPacks())
  }

  async function handlePackImport(file: File) {
    setPackBusy('import')
    setMessage(null)
    try {
      const raw: unknown = JSON.parse(await file.text())
      const result = await importPack(raw)
      await refreshPacks()
      const detail = [
        result.pack.reading ? `阅读 ${result.pack.reading} 套` : '',
        result.pack.listening ? `听力 ${result.pack.listening} 套` : '',
      ]
        .filter(Boolean)
        .join(' · ')
      setMessage(
        `${result.replaced ? '已更新' : '已导入'}题库「${result.pack.name}」：${detail}${
          result.warnings.length ? `（${result.warnings[0]}）` : ''
        }`,
      )
    } catch (err) {
      setMessage(
        err instanceof PackValidationError
          ? `导入失败：${err.issues.slice(0, 3).join('；')}`
          : `导入失败：${err instanceof Error ? err.message : String(err)}`,
      )
    } finally {
      setPackBusy(null)
      if (packInputRef.current) packInputRef.current.value = ''
    }
  }

  async function handlePackExport(pack: PackSummary) {
    setPackBusy(pack.id)
    try {
      const file = await exportPack(pack.id)
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${pack.id}.ielts-pack.json`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setMessage(`导出题库失败：${String(err)}`)
    } finally {
      setPackBusy(null)
    }
  }

  async function handlePackDelete(pack: PackSummary) {
    const ok = window.confirm(
      `删除题库「${pack.name}」？\n\n它名下的题目、练习记录和错题都会一起删除，无法恢复。`,
    )
    if (!ok) return
    setPackBusy(pack.id)
    try {
      await deletePack(pack.id)
      await refreshPacks()
      setMessage(`已删除题库「${pack.name}」。`)
    } catch (err) {
      setMessage(`删除失败：${String(err)}`)
    } finally {
      setPackBusy(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-10 py-10">
      <header className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight">设置</h1>
        <p className="mt-2 text-sm text-muted">数据、备份和这个工作台本身。</p>
      </header>

      {message && (
        <p className="mb-4 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-xs text-accent">
          {message}
        </p>
      )}

      <section className="space-y-4">
        <div className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="text-sm font-medium text-ink">本机数据</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            所有记录只存在这台设备的浏览器里（IndexedDB），不上传任何服务器。清理浏览器数据会一并清掉，记得定期导出备份。
          </p>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-paper px-3 py-3">
              <dt className="text-[10px] text-muted">已用空间</dt>
              <dd className="mt-1 text-sm tabular-nums text-ink">
                {usage ? formatBytes(usage.used) : '—'}
              </dd>
            </div>
            <div className="rounded-xl bg-paper px-3 py-3">
              <dt className="text-[10px] text-muted">可用配额</dt>
              <dd className="mt-1 text-sm tabular-nums text-ink">
                {usage ? formatBytes(usage.quota) : '—'}
              </dd>
            </div>
            <div className="rounded-xl bg-paper px-3 py-3">
              <dt className="text-[10px] text-muted">题库版本</dt>
              <dd className="mt-1 truncate text-sm text-ink">
                {pack.data ? `${pack.data.version}` : '—'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-line bg-panel p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-medium text-ink">题库</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                内置题库可离线使用；也可以导入按模板制作的 JSON 题库包（真题整理、自编题都行）。重新导入同 id 的包会更新它，不影响已有练习记录。
              </p>
            </div>
            <a
              href={`${import.meta.env.BASE_URL}ielts-pack-template.json`}
              download
              className="shrink-0 rounded-lg border border-line bg-panel px-3 py-1.5 text-[11px] text-ink transition-colors hover:border-accent hover:text-accent"
            >
              下载模板
            </a>
          </div>

          <ul className="mt-4 divide-y divide-line">
            {packs.map((pack) => (
              <li key={pack.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
                    <span className="truncate">{pack.name}</span>
                    <span className="rounded bg-paper px-1.5 py-0.5 text-[10px] text-muted">
                      v{pack.version}
                    </span>
                    <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">
                      {pack.source === 'builtin' ? '内置' : '导入'}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] tabular-nums text-muted">
                    阅读 {pack.reading} 套 · 听力 {pack.listening} 套 · 共 {pack.questions} 题
                  </p>
                </div>
                <button
                  type="button"
                  disabled={packBusy !== null}
                  onClick={() => void handlePackExport(pack)}
                  className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:text-ink disabled:opacity-50"
                >
                  导出
                </button>
                {pack.source !== 'builtin' && (
                  <button
                    type="button"
                    disabled={packBusy !== null}
                    onClick={() => void handlePackDelete(pack)}
                    className="shrink-0 rounded-lg border border-warn/30 px-2.5 py-1.5 text-[11px] text-warn transition-colors hover:bg-warn-soft disabled:opacity-50"
                  >
                    删除
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={packBusy !== null}
              onClick={() => packInputRef.current?.click()}
              className="rounded-lg bg-ink px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent disabled:opacity-60"
            >
              {packBusy === 'import' ? '导入中…' : '导入题库包'}
            </button>
            <input
              ref={packInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void handlePackImport(file)
              }}
            />
            <span className="text-[11px] text-muted">
              JSON 格式；内置题库的 id 不能被覆盖。
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="text-sm font-medium text-ink">备份与恢复</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            导出一个 JSON 文件带走全部记录；换设备时在那边导入即可。导入是合并，不会删除已有记录。
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleExport()}
              className="rounded-lg bg-ink px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent disabled:opacity-60"
            >
              {busy === 'export' ? '导出中…' : '导出备份'}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => fileRef.current?.click()}
              className="rounded-lg border border-line bg-panel px-3.5 py-2 text-xs text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
            >
              {busy === 'import' ? '导入中…' : '导入备份'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void handleImport(file)
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-warn/25 bg-panel p-5">
          <h2 className="text-sm font-medium text-warn">清空本机数据</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            删除全部练习记录、错题与题库缓存，回到刚打开这个工作台的状态。题库会在下次访问时自动重新载入。
          </p>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleReset()}
            className="mt-4 rounded-lg border border-warn/40 px-3.5 py-2 text-xs text-warn transition-colors hover:bg-warn-soft disabled:opacity-60"
          >
            {busy === 'reset' ? '清空中…' : '清空全部数据'}
          </button>
        </div>

        <div className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="text-sm font-medium text-ink">关于</h2>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
            <li>版本 0.2.0 · 阅读 + 听力闭环（练习 / 判分 / 复盘 / 错题本）与 JSON 题库导入</li>
            <li>技术栈：React + Vite + TypeScript + Tailwind CSS + Dexie，纯前端、可离线。</li>
            <li>
              内置题库为本项目原创示例，只用于演示流程；正式备考请使用官方授权材料。
            </li>
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted/80">
            <Icon name="flag" size={13} className="mt-0.5 shrink-0" />
            部署到 GitHub Pages 时记得把 vite.config.ts 的 base 改成 /仓库名/，否则静态资源会 404。
          </p>
        </div>
      </section>
    </div>
  )
}
