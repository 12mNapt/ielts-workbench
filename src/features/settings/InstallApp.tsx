import { useEffect, useState } from 'react'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * 「安装到电脑」入口：Chromium 系浏览器触发 beforeinstallprompt 时才显示按钮；
 * 其他情况给出从地址栏安装的说明。安装后进入独立窗口（standalone）运行。
 */
export function InstallApp() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
    if (standalone) setInstalled(true)

    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as InstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPromptEvent(null)
      setMessage('安装完成，可从开始菜单或桌面启动。')
    }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function install() {
    if (!promptEvent) return
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    setPromptEvent(null)
    if (choice.outcome === 'accepted') {
      setMessage('正在安装…安装完成后可从开始菜单启动。')
    } else {
      setMessage('已取消安装；随时可以从地址栏的「安装」按钮再试。')
    }
  }

  if (installed) {
    return <p className="mt-3 text-xs text-accent">当前已在应用窗口中运行（已安装）</p>
  }

  return (
    <div className="mt-3">
      {promptEvent && (
        <button
          type="button"
          onClick={() => void install()}
          className="rounded-xl border border-accent/40 bg-accent-soft px-4 py-2 text-sm text-accent transition-colors hover:border-accent"
        >
          安装到电脑
        </button>
      )}
      {message && <p className="mt-2 text-xs text-muted">{message}</p>}
      <p className="mt-2 text-[11px] leading-relaxed text-muted/80">
        用 Edge / Chrome 打开时，可从地址栏右侧「安装」按钮把工作台固定为独立窗口，断网也能做题。
      </p>
    </div>
  )
}
