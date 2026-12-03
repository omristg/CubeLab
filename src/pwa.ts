import { useSyncExternalStore } from 'react'

interface InstallEvent extends Event { prompt(): Promise<unknown> }
interface Pwa { install?: InstallEvent; update?: boolean; dismissed?: boolean }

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
function reload() {
  if (reloading) return
  reloading = true
  location.reload()
}

/** Moves to the newest version. It reloads even if another tab already switched, or nothing answers. */
export async function applyUpdate() {
  navigator.serviceWorker.addEventListener('controllerchange', reload)
  setTimeout(reload, 4000)
  // Asked again here: the version known earlier may have been replaced since.
  const now = await navigator.serviceWorker.getRegistration().catch(() => undefined)
  if (now?.waiting) now.waiting.postMessage('update')
  else reload()
}

/** At start nothing can be lost, so a version that is ready is used at once. Never twice in a row. */
function updateAtStart() {
  const KEY = 'cubelab:updated-at'
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 60_000) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return false
  }
  void applyUpdate()
  return true
}

export function startPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    set({ install: e as InstallEvent })
  })
  window.addEventListener('appinstalled', () => set({ install: undefined }))
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker
  // Without a controller this is the first install, not an update.
  let controlled = !!sw.controller
  sw.addEventListener('controllerchange', () => {
    // Another tab switched versions; this one still runs the old code.
    if (controlled) set({ update: true })
    controlled = true
  })
  sw.register('./sw.js', { scope: './' }).then((r) => {
    const check = () => {
      if (r.waiting && sw.controller) set({ update: true })
    }
    if (r.waiting && sw.controller && updateAtStart()) return
    check()
    r.active?.postMessage('repair')
    r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', check))
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') r.update().catch(() => {})
    })
  }).catch(() => {
    // The app still works online.
  })
}
