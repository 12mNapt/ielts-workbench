import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { registerSW } from 'virtual:pwa-register'
import { router } from './app/router'
import { markNeedRefresh, markOfflineReady, setRegistration, setUpdateHandler } from './lib/pwa'
import './index.css'

// 桌面端（Tauri）没有 Service Worker 语义，跳过注册；浏览器/PWA 正常注册
const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

if (!isTauri && (location.protocol === 'http:' || location.protocol === 'https:')) {
  // 注册 Service Worker（prompt 模式：新版本就绪后由界面提示用户更新）
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      markNeedRefresh()
    },
    onOfflineReady() {
      markOfflineReady()
    },
    onRegisteredSW(_swUrl, registration) {
      setRegistration(registration ?? null)
    },
    onRegisterError(error) {
      console.warn('[pwa] 注册 Service Worker 失败', error)
    },
  })

  setUpdateHandler(updateSW)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
