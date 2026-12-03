import { useSyncExternalStore } from 'react'

interface InstallEvent extends Event { prompt(): Promise<unknown> }
interface Pwa { install?: InstallEvent; waiting?: ServiceWorker }

let state: Pwa = {}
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
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check))
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {})
    })
  }).catch(() => {
    // The app still works online.
  })
}
