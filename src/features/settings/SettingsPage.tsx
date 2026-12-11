import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/app/icons'
import { useAsync } from '@/lib/useAsync'
import { UpdateCheck } from './UpdateCheck'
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
import {
  BUILTIN_VOCAB_COUNT,
  deleteVocabPack,
  exportVocabPack,
  importVocabPack,
  listVocabPacks,
} from '@/lib/db/vocab'
import { parseVocabPackFile, VocabPackValidationError } from '@/lib/content/vocab-pack'
import { describeAiError, testAiConnection } from '@/lib/ai/client'
import { usageSummary } from '@/lib/ai/cost'
import { InstallApp } from './InstallApp'
import {
  AI_PRESETS,
  PROTOCOL_LABELS,
  REASONING_LABELS,
  applyPreset,
  presetById,
  presetLabel,
  supportsAudioGrade,
  supportsReasoning,
  supportsTranscription,
} from '@/lib/ai/providers'
import {
  getActiveProfileId,
  getAiConfig,
  getAiProfiles,
  isAiConfigured,
  saveAiConfig,
  saveAiProfiles,
  setActiveProfileId,
} from '@/lib/db/settings'
import type { AiConfig, AiProfile, AiProtocol, AiReasoningEffort, VocabPackMeta } from '@/lib/types'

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

  const [vocabPacks, setVocabPacks] = useState<VocabPackMeta[]>([])
  const [vocabBusy, setVocabBusy] = useState<string | null>(null)
  const vocabInputRef = useRef<HTMLInputElement>(null)

  const [ai, setAi] = useState<AiConfig | null>(null)
  const [aiBusy, setAiBusy] = useState<'save' | 'test' | null>(null)
  const [aiMessage, setAiMessage] = useState<string | null>(null)
  const [profiles, setProfiles] = useState<AiProfile[]>([])
  const [profileName, setProfileName] = useState('')
  const [activeProfile, setActiveProfile] = useState('')

  useEffect(() => {
    void listPacks()
      .then(setPacks)
      .catch(() => {})
    void listVocabPacks()
      .then(setVocabPacks)
      .catch(() => {})
    void getAiConfig()
      .then(setAi)
      .catch(() => {})
    void getAiProfiles()
      .then(setProfiles)
      .catch(() => {})
    void getActiveProfileId()
      .then(setActiveProfile)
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

  /* ---------------------------------------------------------------- 词库 */

  async function refreshVocabPacks() {
    setVocabPacks(await listVocabPacks())
  }

  async function handleVocabImport(file: File) {
    setVocabBusy('import')
    setMessage(null)
    try {
      const text = await file.text()
      const looksJson = text.trimStart().startsWith('{')
      const raw: unknown = looksJson ? JSON.parse(text) : text
      const parsed = parseVocabPackFile(raw)
      const result = await importVocabPack(parsed.file)
      await refreshVocabPacks()
      setMessage(
        `${result.replaced ? '已更新' : '已导入'}词库「${result.pack.name}」：${result.count} 词${
          parsed.warnings.length ? `（${parsed.warnings[0]}）` : ''
        }`,
      )
    } catch (err) {
      setMessage(
        err instanceof VocabPackValidationError
          ? `词库导入失败：${err.issues.slice(0, 3).join('；')}`
          : `词库导入失败：${err instanceof Error ? err.message : String(err)}`,
      )
    } finally {
      setVocabBusy(null)
      if (vocabInputRef.current) vocabInputRef.current.value = ''
    }
  }

  async function handleVocabExport(pack: VocabPackMeta) {
    setVocabBusy(pack.id)
    try {
      const file = await exportVocabPack(pack.id)
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${pack.id}.vocab-pack.json`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setMessage(`导出词库失败：${String(err)}`)
    } finally {
      setVocabBusy(null)
    }
  }

  async function handleVocabDelete(pack: VocabPackMeta) {
    const ok = window.confirm(`删除词库「${pack.name}」？\n\n它名下的词条和复习进度会一起删除，无法恢复。`)
    if (!ok) return
    setVocabBusy(pack.id)
    try {
      const removed = await deleteVocabPack(pack.id)
      await refreshVocabPacks()
      setMessage(`已删除词库「${pack.name}」：${removed} 个词条。`)
    } catch (err) {
      setMessage(`删除词库失败：${String(err)}`)
    } finally {
      setVocabBusy(null)
    }
  }

  /* ---------------------------------------------------------------- AI */

  function updateAi(patch: Partial<AiConfig>) {
    setAi((prev) => (prev ? { ...prev, ...patch } : prev))
  }

  function handleAiPreset(id: string) {
    setAi((prev) => (prev ? applyPreset(prev, id) : prev))
    setAiMessage(null)
  }

  async function handleLoadProfile(id: string) {
    const profile = profiles.find((item) => item.id === id)
    setActiveProfile(id)
    if (!profile) return
    setAi(profile.config)
    setProfileName(profile.name)
    setAiMessage(`已切换到配置「${profile.name}」`)
    await setActiveProfileId(id).catch(() => {})
  }

  async function handleSaveProfile() {
    if (!ai) return
    const name = profileName.trim() || presetLabel(ai.provider)
    const existing = profiles.find((item) => item.id === activeProfile)
    const profile: AiProfile = {
      id: existing?.id ?? `prof-${Date.now().toString(36)}`,
      name,
      config: ai,
      updatedAt: Date.now(),
    }
    const next = existing ? profiles.map((item) => (item.id === profile.id ? profile : item)) : [...profiles, profile]
    try {
      await saveAiProfiles(next)
      await setActiveProfileId(profile.id)
      setProfiles(next)
      setActiveProfile(profile.id)
      setProfileName(name)
      setAiMessage(`已保存为配置「${name}」，可在上方切换。`)
    } catch (err) {
      setAiMessage(`保存配置失败：${String(err)}`)
    }
  }

  async function handleDeleteProfile() {
    if (!activeProfile) return
    const target = profiles.find((item) => item.id === activeProfile)
    if (target && !window.confirm(`删除配置「${target.name}」？保存的 Key 也会一并删除。`)) return
    const next = profiles.filter((item) => item.id !== activeProfile)
    try {
      await saveAiProfiles(next)
      await setActiveProfileId('')
      setProfiles(next)
      setActiveProfile('')
      setProfileName('')
      setAiMessage('配置已删除；当前表单内容仍可继续使用。')
    } catch (err) {
      setAiMessage(`删除配置失败：${String(err)}`)
    }
  }

  async function handleAiSave() {
    if (!ai) return
    setAiBusy('save')
    setAiMessage(null)
    try {
      await saveAiConfig(ai)
      setAiMessage('已保存。Key 只存在本机浏览器里，不会上传到任何服务器。')
    } catch (err) {
      setAiMessage(`保存失败：${String(err)}`)
    } finally {
      setAiBusy(null)
    }
  }

  async function handleAiTest() {
    if (!ai) return
    setAiBusy('test')
    setAiMessage(null)
    try {
      // 用表单里的当前配置直接测试，不落库也不要求先启用
      const result = await testAiConnection(ai)
      setAiMessage(
        `连接成功 · ${result.model} 回复「${result.text}」 · ${usageSummary(result.usage, ai.pricing)}（配置尚未保存）`,
      )
    } catch (err) {
      setAiMessage(`连接失败：${describeAiError(err)}`)
    } finally {
      setAiBusy(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-10 py-10">
      <header className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight">设置</h1>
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
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-medium text-ink">词库</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                内置 {BUILTIN_VOCAB_COUNT} 个高频词；也可以导入自己的词表（JSON 或 CSV），导入后立即进入间隔复习队列。重新导入同 id 的词库会更新它，已复习过的词保留进度。
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <a
                href={`${import.meta.env.BASE_URL}vocab-pack-template.json`}
                download
                className="rounded-lg border border-line bg-panel px-3 py-1.5 text-[11px] text-ink transition-colors hover:border-accent hover:text-accent"
              >
                JSON 模板
              </a>
              <a
                href={`${import.meta.env.BASE_URL}vocab-pack-template.csv`}
                download
                className="rounded-lg border border-line bg-panel px-3 py-1.5 text-[11px] text-ink transition-colors hover:border-accent hover:text-accent"
              >
                CSV 模板
              </a>
            </div>
          </div>

          {vocabPacks.length > 0 ? (
            <ul className="mt-4 divide-y divide-line">
              {vocabPacks.map((pack) => (
                <li key={pack.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
                      <span className="truncate">{pack.name}</span>
                      <span className="rounded bg-paper px-1.5 py-0.5 text-[10px] text-muted">v{pack.version}</span>
                      <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">导入</span>
                    </p>
                    <p className="mt-1 text-[11px] tabular-nums text-muted">{pack.count} 词</p>
                  </div>
                  <button
                    type="button"
                    disabled={vocabBusy !== null}
                    onClick={() => void handleVocabExport(pack)}
                    className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:text-ink disabled:opacity-50"
                  >
                    导出
                  </button>
                  <button
                    type="button"
                    disabled={vocabBusy !== null}
                    onClick={() => void handleVocabDelete(pack)}
                    className="shrink-0 rounded-lg border border-warn/30 px-2.5 py-1.5 text-[11px] text-warn transition-colors hover:bg-warn-soft disabled:opacity-50"
                  >
                    删除
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-[11px] text-muted">
              还没有导入词库。下载模板照着填，或直接用 CSV 整理自己的生词表。
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={vocabBusy !== null}
              onClick={() => vocabInputRef.current?.click()}
              className="rounded-lg bg-ink px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent disabled:opacity-60"
            >
              {vocabBusy === 'import' ? '导入中…' : '导入词库'}
            </button>
            <input
              ref={vocabInputRef}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void handleVocabImport(file)
              }}
            />
            <span className="text-[11px] text-muted">
              CSV 表头：term, meaning, phonetic, pos, example, exampleCn, synonyms, tags（后六列可选）
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-panel p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-medium text-ink">AI 批改 · 写作与口语</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                接入你自己的接口：官方 API、中转站或自建服务都行，支持 OpenAI 兼容、Anthropic Messages 与 Gemini
                generateContent 三种协议。作文按官方四项标准批改并给出逐句建议；口语先转写做内容评分，发音由可选的音频模型评估。
                未配置、失败或额度不足时自动回落到自评。
              </p>
            </div>
            {ai && (
              <label className="flex shrink-0 items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={ai.enabled}
                  onChange={(event) => updateAi({ enabled: event.target.checked })}
                  className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                />
                启用
              </label>
            )}
          </div>

          {ai && (
            <div className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-paper px-3 py-3">
              <label className="min-w-[170px] flex-1 text-[11px] text-muted">
                已保存的配置
                <select
                  value={activeProfile}
                  onChange={(event) => void handleLoadProfile(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent"
                >
                  <option value="">（当前表单）</option>
                  {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-[170px] flex-1 text-[11px] text-muted">
                配置名称
                <input
                  value={profileName}
                  onChange={(event) => setProfileName(event.target.value)}
                  placeholder="如：DeepSeek 主力 / 本地自建"
                  className="mt-1 w-full rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent"
                />
              </label>
              <button
                type="button"
                onClick={() => void handleSaveProfile()}
                className="rounded-lg border border-line bg-panel px-3 py-1.5 text-[11px] text-ink transition-colors hover:border-accent hover:text-accent"
              >
                保存为配置
              </button>
              <button
                type="button"
                disabled={!activeProfile}
                onClick={() => void handleDeleteProfile()}
                className="rounded-lg border border-warn/30 px-3 py-1.5 text-[11px] text-warn transition-colors hover:bg-warn-soft disabled:opacity-40"
              >
                删除
              </button>
            </div>
          )}

          {ai && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-[11px] text-muted">
                服务提供方
                <select
                  value={ai.provider}
                  onChange={(event) => handleAiPreset(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-accent"
                >
                  {AI_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[11px] text-muted">
                协议
                <select
                  value={ai.protocol}
                  onChange={(event) => updateAi({ protocol: event.target.value as AiProtocol })}
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-accent"
                >
                  {(Object.keys(PROTOCOL_LABELS) as AiProtocol[]).map((protocol) => (
                    <option key={protocol} value={protocol}>
                      {PROTOCOL_LABELS[protocol]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[11px] text-muted">
                Base URL
                <input
                  value={ai.baseUrl}
                  onChange={(event) => updateAi({ baseUrl: event.target.value })}
                  placeholder="https://api.openai.com/v1"
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-accent"
                />
              </label>
              <label className="text-[11px] text-muted">
                模型
                <input
                  value={ai.model}
                  onChange={(event) => updateAi({ model: event.target.value })}
                  placeholder="gpt-4o-mini"
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-accent"
                />
              </label>
              <label className="text-[11px] text-muted">
                API Key
                <input
                  type="password"
                  autoComplete="off"
                  value={ai.apiKey}
                  onChange={(event) => updateAi({ apiKey: event.target.value })}
                  placeholder="sk-…"
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-accent"
                />
              </label>
              <label className="text-[11px] text-muted">
                转写模型（可选）
                <input
                  value={ai.transcribeModel}
                  onChange={(event) => updateAi({ transcribeModel: event.target.value })}
                  placeholder="whisper-1 / gemini-2.5-flash"
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-accent"
                />
              </label>
              <label className="text-[11px] text-muted">
                音频评估模型（可选）
                <input
                  value={ai.audioModel}
                  onChange={(event) => updateAi({ audioModel: event.target.value })}
                  placeholder="gpt-4o-audio-preview / gemini-2.5-flash"
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-accent"
                />
              </label>
            </div>
          )}

          {ai && presetById(ai.provider) && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted">{presetById(ai.provider)?.note}</p>
          )}

          {ai && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              自动转写：{supportsTranscription(ai) ? '可用' : '不可用，需手动输入作答文本'} · 发音评估：
              {supportsAudioGrade(ai) ? '可用' : '不可用，发音保留自评'}
            </p>
          )}

          {ai && (
            <div className="mt-3 grid gap-3 rounded-xl bg-paper px-3 py-3 sm:grid-cols-2">
              <label className="text-[11px] text-muted">
                推理强度
                <select
                  value={ai.reasoning}
                  onChange={(event) => updateAi({ reasoning: event.target.value as AiReasoningEffort })}
                  disabled={!supportsReasoning(ai)}
                  className="mt-1 w-full rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent disabled:opacity-50"
                >
                  {(Object.keys(REASONING_LABELS) as AiReasoningEffort[]).map((effort) => (
                    <option key={effort} value={effort}>
                      {REASONING_LABELS[effort]}
                    </option>
                  ))}
                </select>
              </label>
              {ai.reasoning === 'custom' ? (
                <label className="text-[11px] text-muted">
                  思考预算（tokens）
                  <input
                    type="number"
                    min={0}
                    step={256}
                    value={ai.thinkingBudget}
                    onChange={(event) => updateAi({ thinkingBudget: Number(event.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs tabular-nums text-ink outline-none focus:border-accent"
                  />
                </label>
              ) : (
                <p className="self-end text-[11px] leading-relaxed text-muted">
                  OpenAI 协议发送 reasoning_effort；Anthropic / Gemini 发送对应思考预算 token。
                </p>
              )}
              <label className="text-[11px] text-muted">
                输入单价（USD / 1M tokens）
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={ai.pricing.inputPerM}
                  onChange={(event) => updateAi({ pricing: { ...ai.pricing, inputPerM: Number(event.target.value) || 0 } })}
                  className="mt-1 w-full rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs tabular-nums text-ink outline-none focus:border-accent"
                />
              </label>
              <label className="text-[11px] text-muted">
                输出单价（USD / 1M tokens）
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={ai.pricing.outputPerM}
                  onChange={(event) => updateAi({ pricing: { ...ai.pricing, outputPerM: Number(event.target.value) || 0 } })}
                  className="mt-1 w-full rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs tabular-nums text-ink outline-none focus:border-accent"
                />
              </label>
              <p className="text-[11px] leading-relaxed text-muted sm:col-span-2">
                单价只用于本地估算：测试连接与批改结果会显示本次大致 token 用量和按此单价计算的费用；设为 0 则只显示 tokens。
              </p>
            </div>
          )}

          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            预设会自动填充协议、Base URL、最新默认模型与参考单价，选好后仍可改任何字段，模型名可手填。Anthropic 协议不支持音频，
            口语请手填作答文本；自建服务与中转站注意浏览器直连需要 CORS。测试连接会用当前填写的配置真实请求一次模型，不会提前保存。
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!ai || aiBusy !== null}
              onClick={() => void handleAiSave()}
              className="rounded-lg bg-ink px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent disabled:opacity-60"
            >
              {aiBusy === 'save' ? '保存中…' : '保存配置'}
            </button>
            <button
              type="button"
              disabled={!ai || aiBusy !== null}
              onClick={() => void handleAiTest()}
              className="rounded-lg border border-line bg-panel px-3.5 py-2 text-xs text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
            >
              {aiBusy === 'test' ? '测试中…' : '测试连接'}
            </button>
            <span className="text-[11px] text-muted">
              {ai && isAiConfigured(ai) ? '已配置，可在写作 / 口语复盘页请求批改' : '未启用或配置不完整'}
            </span>
          </div>

          {aiMessage && (
            <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-[11px] leading-relaxed text-muted">{aiMessage}</p>
          )}
          <p className="mt-3 text-[11px] leading-relaxed text-warn/80">
            提示：Key 以明文保存在本机浏览器 IndexedDB 中，备份文件不会导出它；公共电脑上用完请清空。浏览器直连要求接口允许跨域（CORS），必要时用你自己的代理转发。
          </p>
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
          <p className="mt-2 text-xs text-muted">版本 {__APP_VERSION__}</p>
          <UpdateCheck />
          <InstallApp />
        </div>
      </section>
    </div>
  )
}
