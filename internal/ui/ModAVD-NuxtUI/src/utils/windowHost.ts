import { ref } from 'vue'

export type ResizeEdge =
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'

interface WebView2Bridge {
  postMessage: (message: unknown) => void
  addEventListener: (type: 'message', listener: (event: MessageEvent) => void) => void
}

interface ChromeWithWebView {
  webview?: WebView2Bridge
}

function getWebView(): WebView2Bridge | null {
  const w = window as unknown as { chrome?: ChromeWithWebView }
  const wv = w.chrome?.webview
  if (wv && typeof wv.postMessage === 'function') return wv
  return null
}

function queryFramelessFlag(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('frameless') === '1'
  } catch {
    return false
  }
}

/** True when hosted inside the native frameless WebView2 window (or forced via ?frameless=1 for preview/tests). */
export const isFramelessHost: boolean = Boolean(getWebView()) || queryFramelessFlag()

/** Mirrors Win32 IsZoomed(hwnd) pushed by the Go WebView2 host. */
export const isMaximized = ref<boolean>(false)

let initialized = false

function postToHost(payload: Record<string, unknown>): void {
  const wv = getWebView()
  if (!wv) return
  try {
    wv.postMessage(payload)
  } catch {
    // ignore when host is tearing down
  }
}

export function initWindowHost(): void {
  if (initialized || !isFramelessHost) return
  initialized = true

  const wv = getWebView()
  if (wv && typeof wv.addEventListener === 'function') {
    wv.addEventListener('message', (event: MessageEvent) => {
      const data = typeof event.data === 'string'
        ? (() => { try { return JSON.parse(event.data) } catch { return null } })()
        : event.data
      if (data && typeof data === 'object' && data.type === 'windowState') {
        isMaximized.value = Boolean(data.maximized)
      }
    })
  }
  postToHost({ type: 'ready' })
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return Boolean(target.closest('button, a, input, select, textarea, [role="button"], [data-no-drag]'))
}

export function startWindowDrag(event: MouseEvent): void {
  if (!isFramelessHost || event.button !== 0 || isInteractiveTarget(event.target)) return
  if (event.detail >= 2) {
    event.preventDefault()
    toggleWindowMaximize()
    return
  }
  event.preventDefault()
  postToHost({ type: 'drag' })
}

export function onTitlebarDblClick(event: MouseEvent): void {
  if (!isFramelessHost || isInteractiveTarget(event.target)) return
  event.preventDefault()
  toggleWindowMaximize()
}

export function startWindowResize(edge: ResizeEdge, event: MouseEvent): void {
  if (!isFramelessHost || event.button !== 0) return
  event.preventDefault()
  postToHost({ type: 'resize', edge })
}

export function minimizeWindow(): void {
  postToHost({ type: 'minimize' })
}

export function toggleWindowMaximize(): void {
  postToHost({ type: 'toggleMaximize' })
}

export function closeWindow(): void {
  postToHost({ type: 'close' })
}

export function syncHostTheme(dark: boolean): void {
  if (!isFramelessHost) return
  postToHost({ type: 'theme', dark })
}

export function openExternalURL(url: string): boolean {
  if (!isFramelessHost || !getWebView()) return false
  postToHost({ type: 'openExternal', url })
  return true
}
