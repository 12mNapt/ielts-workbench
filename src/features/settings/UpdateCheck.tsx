import { useEffect, useState } from 'react'
import {
  applyUpdate,
  checkForUpdate,
  getPwaSnapshot,
  subscribePwa,
  type UpdateStatus,
} from '../../lib/pwa'

const STATUS_TEXT: Record<UpdateStatus, string> = {
  idle: '',
  checking: '正在检查…',
  latest: `已是最新版本（v${__APP_VERSION__}）`,
  available: '发现新版本，可立即更新',
  unsupported: '当前环境不支持自动更新检测',
  error: '检查失败，请稍后再试',
}

/** 设置 → 关于：检查更新 / 立即更新 */
export function UpdateCheck() {
  const [snapshot, setSnapshot] = useState(getPwaSnapshot)
  const [applying, setApplying] = useState(false)

  useEffect(() => subscribePwa(() => setSnapshot(getPwaSnapshot())), [])

  async function handleCheck() {
    await checkForUpdate()
  }

  async function handleUpdate() {
    setApplying(true)
    try {
      await applyUpdate()
    } finally {
      setApplying(false)
    }
  }

  const busy = snapshot.status === 'checking' || applying

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleCheck()}
        className="rounded-lg border border-line bg-paper px-3 py-1.5 text-xs text-ink transition-colors hover:border-ink/30 disabled:opacity-60"
      >
        {snapshot.status === 'checking' ? '检查中…' : '检查更新'}
      </button>
      {snapshot.status === 'available' && (
        <button
          type="button"
          disabled={applying}
          onClick={() => void handleUpdate()}
          className="rounded-lg bg-accent px-3 py-1.5 text-xs text-white transition-colors hover:bg-[#1a5f4f] disabled:opacity-60"
        >
          {applying ? '更新中…' : '立即更新'}
        </button>
      )}
      <span aria-live="polite" className="text-xs text-muted">
        {STATUS_TEXT[snapshot.status]}
      </span>
    </div>
  )
}
