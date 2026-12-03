import { useSyncExternalStore } from 'react'

interface InstallEvent extends Event { prompt(): Promise<unknown> }
interface Pwa { install?: InstallEvent; waiting?: ServiceWorker; dismissed?: boolean }

// All sites on one github.io account share storage, so the key must be unique to this app.
const DISMISSED = 'cubelab:install-dismissed'
function wasDismissed() {
  try {
    return localStorage.getItem(DISMISSED) === '1'
  } catch {
    return false
  }
}

export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
/** iPhone and iPad have no install prompt. iPadOS presents itself as a Mac with touch. */
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

let state: Pwa = { dismissed: wasDismissed() }
const listeners = new Set<() => void>()
const set = (patch: Pwa) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const usePwa = () => useSyncExternalStore(subscribe, () => state)

export async function install() {
  const event = state.install
  set({ install: undefined })
  await event?.prompt()
}

export function dismissInstall() {
  try {
    localStorage.setItem(DISMISSED, '1')
  } catch {
    // Hidden until the next visit.
  }
  set({ dismissed: true })
}

let reloading = false
export function applyUpdate() {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!reloading) location.reload()
    reloading = true
  })
  state.waiting?.postMessage('update')
}

export function startPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    set({ install: e as InstallEvent })
  })
  window.addEventListener('appinstalled', () => set({ install: undefined }))
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
    const check = () => {
      // Without a controller this is the first install, not an update.
      if (reg.waiting && navigator.serviceWorker.controller) set({ waiting: reg.waiting })
    }
    check()
    reg.active?.postMessage('repair')
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check))
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {})
    })
  }).catch(() => {
    // The app still works online.
  })
}
