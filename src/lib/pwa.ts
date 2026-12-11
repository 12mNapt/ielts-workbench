/**
 * PWA 状态与更新检查（单例，供更新横幅、设置页「检查更新」共用）。
 *
 * 注册本身在 main.tsx 完成（registerSW），这里只保存注册结果与回调；
 * 页面组件通过 subscribePwa 订阅状态变化。
 */

export type UpdateStatus = 'idle' | 'checking' | 'latest' | 'available' | 'unsupported' | 'error'

export interface PwaSnapshot {
  /** 是否有等待接管的新版本 */
  needRefresh: boolean
  /** 首次缓存完成（可离线使用） */
  offlineReady: boolean
  /** 最近一次「检查更新」的结果 */
  status: UpdateStatus
  registration: ServiceWorkerRegistration | null
}

type UpdateFn = (reloadPage?: boolean) => Promise<void>

let updateFn: UpdateFn | null = null
let snapshot: PwaSnapshot = {
  needRefresh: false,
  offlineReady: false,
  status: 'idle',
  registration: null,
}

const listeners = new Set<() => void>()

function emit(patch: Partial<PwaSnapshot>) {
  snapshot = { ...snapshot, ...patch }
  for (const listener of listeners) listener()
}

export function subscribePwa(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getPwaSnapshot(): PwaSnapshot {
  return snapshot
}

export function setUpdateHandler(fn: UpdateFn | null) {
  updateFn = fn
}

export function setRegistration(reg: ServiceWorkerRegistration | null) {
  emit({ registration: reg })
}

export function markNeedRefresh() {
  emit({ needRefresh: true, status: 'available' })
}

export function markOfflineReady() {
  emit({ offlineReady: true })
}

export function dismissUpdateBanner() {
  emit({ needRefresh: false })
}

/** 立即应用新版本：通知等待中的 Service Worker 接管并刷新页面 */
export async function applyUpdate(): Promise<boolean> {
  if (!updateFn) return false
  await updateFn(true)
  return true
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * 检查更新：触发一次 Service Worker update()，并等待新版本进入 waiting。
 * 返回最近结果（同时写入 snapshot.status）。
 */
export async function checkForUpdate(): Promise<UpdateStatus> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    emit({ status: 'unsupported' })
    return 'unsupported'
  }

  emit({ status: 'checking' })

  let reg: ServiceWorkerRegistration | null = snapshot.registration
  if (!reg) {
    try {
      reg = (await navigator.serviceWorker.getRegistration()) ?? null
    } catch {
      reg = null
    }
  }
  if (!reg) {
    emit({ status: 'unsupported' })
    return 'unsupported'
  }
  emit({ registration: reg })

  try {
    await reg.update()
  } catch {
    emit({ status: 'error' })
    return 'error'
  }

  // 新 SW 的安装是异步的：最多等约 6 秒，看它是否停在 waiting。
  for (let i = 0; i < 20; i += 1) {
    if (reg.waiting) {
      emit({ needRefresh: true, status: 'available' })
      return 'available'
    }
    if (!reg.installing) break
    await sleep(300)
  }

  if (reg.waiting) {
    emit({ needRefresh: true, status: 'available' })
    return 'available'
  }

  emit({ status: 'latest' })
  return 'latest'
}
