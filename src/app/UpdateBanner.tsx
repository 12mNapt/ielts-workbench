import { useEffect, useState } from 'react'
import {
  applyUpdate,
  checkForUpdate,
  dismissUpdateBanner,
  getPwaSnapshot,
  subscribePwa,
} from '../lib/pwa'

/**
 * 全局 PWA 提示条：
 * - 发现新版本时固定在底部，提供「立即更新 / 稍后」；
 * - 首次缓存完成时短暂提示「已可离线使用」。
 */
export function UpdateBanner() {
  const [snapshot, setSnapshot] = useState(getPwaSnapshot)
  const [applying, setApplying] = useState(false)
  const [showOfflineToast, setShowOfflineToast] = useState(false)

  useEffect(() => subscribePwa(() => setSnapshot(getPwaSnapshot())), [])

  useEffect(() => {
    if (!snapshot.offlineReady) return
    setShowOfflineToast(true)
    const timer = window.setTimeout(() => setShowOfflineToast(false), 4200)
    return () => window.clearTimeout(timer)
  }, [snapshot.offlineReady])

  // 每 30 分钟、以及窗口重新可见时静默检查一次更新
  useEffect(() => {
    const timer = window.setInterval(() => {
      void checkForUpdate()
    }, 30 * 60 * 1000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkForUpdate()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  async function handleUpdate() {
    setApplying(true)
    try {
      await applyUpdate()
    } finally {
      setApplying(false)
    }
  }

  if (snapshot.needRefresh) {
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <div
          role="status"
          className="pointer-events-auto flex items-center gap-4 rounded-xl border border-line bg-panel px-4 py-3 shadow-[0_12px_32px_rgba(27,29,31,0.12)]"
        >
          <div>
            <p className="text-sm text-ink">工作台有新版本</p>
            <p className="mt-0.5 text-xs text-muted">更新会刷新页面，已保存的练习与错题不会丢失。</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={dismissUpdateBanner}
              className="rounded-lg px-2.5 py-1.5 text-xs text-muted transition-colors hover:bg-paper hover:text-ink"
            >
              稍后
            </button>
            <button
              type="button"
              disabled={applying}
              onClick={() => void handleUpdate()}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs text-white transition-colors hover:bg-[#1a5f4f] disabled:opacity-60"
            >
              {applying ? '更新中…' : '立即更新'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (showOfflineToast) {
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <div
          role="status"
          className="pointer-events-auto rounded-xl border border-line bg-panel px-4 py-2.5 text-xs text-muted shadow-[0_12px_32px_rgba(27,29,31,0.10)]"
        >
          本页已缓存，断网后仍可使用。
        </div>
      </div>
    )
  }

  return null
}
