import { useSyncExternalStore } from 'react'
import { exportBackup } from './backup'
import { applyRecords, decodeShard, encodeShard, flatten, hasData, join, mergeRemote, settle, shardRecords, track, unsentShards, type Join, type Records } from './engine/sync'
import { pruneFiles } from './files'
import type { Remote } from './firebase'
import { cleanState, getState, hasSavedState, reloadState, replaceState, subscribe as onState } from './store'

const KEY = 'cubelab:sync:v1'
const PUSH_DELAY = 15_000
const PULL_EVERY = 10 * 60_000

/** Accounts only run where the address belongs to CubeLab alone, not on a shared github.io address. */
export const accountsAvailable = () => ['cubelab-53853.web.app', 'cubelab-53853.firebaseapp.com', 'localhost'].includes(location.hostname)

export interface SyncView {
  phase: 'idle' | 'loading' | 'out' | 'choose' | 'syncing' | 'synced' | 'waiting' | 'error'
  email?: string
  message?: string
  /** At the choice: the data on this device came from a different account. */
  otherAccount?: boolean
  lastSync?: number
}
let view: SyncView = { phase: 'idle' }
const listeners = new Set<() => void>()
const show = (patch: Partial<SyncView>) => {
  view = { ...view, ...patch }
  listeners.forEach((l) => l())
}
const listen = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const useSync = () => useSyncExternalStore(listen, () => view)

interface Meta { uid: string; recs: Records }
function readMeta(): Meta | undefined {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return m && typeof m.uid === 'string' && typeof m.recs === 'object' && m.recs ? m : undefined
  } catch {
    return undefined
  }
}
const writeMeta = (m: Meta) => localStorage.setItem(KEY, JSON.stringify(m))
const dropMeta = () => localStorage.removeItem(KEY)

/** Notes local edits with their time, also while signed out or offline. */
function noteEdits(): Meta | undefined {
  const meta = readMeta()
  if (!meta) return undefined
  // Without saved state, everything would look deleted.
  if (!hasSavedState()) {
    dropMeta()
    return undefined
  }
  reloadState()
  const recs = track(flatten(getState()), meta.recs, Date.now())
  if (recs === meta.recs) return meta
  const next = { uid: meta.uid, recs }
  writeMeta(next)
  return next
}

/** Saves records and shows them in the app. */
function adopt(owner: string, recs: Records, base = getState()) {
  const state = cleanState(applyRecords(base, recs))
  const after = flatten(state)
  const sorted = (f: Record<string, string>) => JSON.stringify(Object.entries(f).sort())
  const same = base === getState() && sorted(flatten(base)) === sorted(after)
  writeMeta({ uid: owner, recs: settle(recs, after) })
  if (!same || !hasSavedState()) replaceState(state)
}

const decodeAll = (stored: Record<string, unknown>): Records =>
  Object.assign({}, ...Object.entries(stored).map(([s, d]) => decodeShard(s, d)))
const live = (recs: Records) => Object.fromEntries(Object.entries(recs).filter(([, r]) => r.j !== undefined))

let fb: typeof import('./firebase') | undefined
let uid: string | undefined
let remote: Remote | undefined
let lastPull = 0
let pushTimer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | undefined
let again: boolean | undefined
/** Set while the account is being deleted, so nothing is uploaded meanwhile. */
let paused = false

async function push(owner: string, to: Remote) {
  const start = noteEdits()
  if (start?.uid !== owner) return
  let problem: unknown
  for (const shard of unsentShards(start.recs)) {
    let sent: Records = {}
    try {
      await to.merge(shard, (stored) => {
        const meta = readMeta()
        const mine = meta?.uid === owner ? shardRecords(meta.recs, shard) : {}
        sent = mergeRemote(mine, decodeShard(shard, stored))
        return encodeShard(sent)
      })
    } catch (e) {
      // One refused document must not hold back the others.
      problem ??= e
      continue
    }
    const meta = noteEdits()
    if (meta?.uid !== owner || uid !== owner) return
    adopt(owner, mergeRemote(meta.recs, sent))
  }
  if (problem) throw problem
}

async function run(pull: boolean) {
  const me = uid
  const r = remote
  if (!me || !r || paused) return
  show({ phase: 'syncing', message: undefined })
  try {
    if (pull || readMeta()?.uid !== me) {
      const got = decodeAll(await r.list())
      if (uid !== me) return
      const meta = noteEdits()
      if (meta?.uid === me) adopt(me, mergeRemote(meta.recs, got))
      else {
        const flat = flatten(getState())
        const local = hasData(flat)
        if (local && (meta || hasData(live(got)))) return show({ phase: 'choose', otherAccount: !!meta })
        adopt(me, join('merge', flat, got, Date.now()))
      }
      lastPull = Date.now()
    }
    await push(me, r)
    if (uid === me) show({ phase: 'synced', lastSync: Date.now() })
  } catch (e) {
    if (uid === me) fail(e)
  }
}

function fail(e: unknown) {
  const code = String((e as { code?: string })?.code ?? '')
  if (!navigator.onLine || /unavailable|network|deadline/.test(code)) {
    return show({ phase: 'waiting', message: 'No connection. Changes are kept here and sent later.' })
  }
  console.error(e)
  show({
    phase: 'error',
    message: /permission-denied/.test(code) ? 'The account storage refused access. Try signing out and in again.'
      : /resource-exhausted/.test(code) ? 'The storage limit for today was reached. Changes are kept here and sent later.'
      : 'Sync did not work. Changes are kept on this device.',
  })
}

/** One sync at a time, also across tabs. */
function sync(pull: boolean): Promise<void> {
  if (view.phase === 'choose') return Promise.resolve()
  if (running) {
    again = again || pull
    return running
  }
  const go = () => run(pull)
  running = Promise.resolve(navigator.locks ? navigator.locks.request('cubelab-sync', go) : go()).then(() => undefined).finally(() => {
    running = undefined
    if (again === undefined) return
    const p = again
    again = undefined
    void sync(p)
  })
  return running
}
export const syncNow = () => sync(true)

/** Answer to the first sign-in question. A backup is downloaded before anything is replaced. */
export async function chooseJoin(how: Join) {
  const me = uid
  const r = remote
  if (view.phase !== 'choose' || !me || !r) return
  const { otherAccount } = view
  show({ phase: 'syncing' })
  try {
    const got = decodeAll(await r.list())
    if (uid !== me) return
    download(await exportBackup(true))
    reloadState()
    const base = how === 'account' ? { ...cleanState(null), library: getState().library.filter((i) => i.kind === 'pdf') } : getState()
    adopt(me, join(how, flatten(getState()), got, Date.now()), base)
    lastPull = Date.now()
  } catch (e) {
    if (uid !== me) return
    fail(e)
    return show({ phase: 'choose', otherAccount })
  }
  await sync(false)
}

function download(blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `cubelab-backup-before-sign-in-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

let opening: Promise<void> | undefined
/** Loads the account code and restores the sign-in. */
export function openAccounts(): Promise<void> {
  if (!accountsAvailable()) return Promise.resolve()
  return (opening ??= (async () => {
    show({ phase: 'loading', message: undefined })
    try {
      fb = await import('./firebase')
      fb.onUser((u) => {
        uid = u?.uid
        remote = u ? fb!.remoteOf(u.uid) : undefined
        if (!u) return show({ phase: 'out', email: undefined, otherAccount: undefined })
        show({ phase: 'syncing', email: u.email ?? 'Google account', message: undefined })
        void sync(true)
      })
    } catch {
      opening = undefined
      show({ phase: 'waiting', message: 'Could not load the account service. Check the connection.' })
    }
  })())
}

export async function signIn() {
  show({ message: undefined })
  try {
    await fb!.signIn()
  } catch (e) {
    show({ message: signInProblem(e) })
  }
}
function signInProblem(e: unknown): string | undefined {
  const code = String((e as { code?: string })?.code ?? '')
  if (/popup-closed|cancelled-popup/.test(code)) return undefined
  console.error(e)
  if (/popup-blocked/.test(code)) return 'The browser blocked the sign-in window. Allow pop-ups for this site and try again.'
  if (/network/.test(code)) return 'No connection. Try again when online.'
  if (/operation-not-allowed|configuration-not-found/.test(code)) return 'Google sign-in is not turned on for this project yet.'
  if (/unauthorized-domain/.test(code)) return 'Sign-in is not allowed from this address.'
  if (/user-mismatch/.test(code)) return 'That is a different Google account.'
  return 'Sign-in did not work. Please try again.'
}

/** Unsent changes are tried once more. With remove, this device is emptied, unless something is unsent. */
export async function signOut(remove: boolean) {
  if (view.phase !== 'choose') {
    await sync(false)
    const meta = noteEdits()
    if (remove && (meta?.uid !== uid || unsentShards(meta?.recs ?? {}).length)) {
      return show({ message: 'Some changes are not in your account yet. Nothing was removed. Try again when online.' })
    }
  }
  uid = undefined
  clearTimeout(pushTimer)
  pushTimer = undefined
  await fb!.leave()
  if (remove) {
    dropMeta()
    replaceState(cleanState(null))
    await pruneFiles([]).catch(() => undefined)
  }
}

export async function deleteAccount() {
  try {
    await fb!.confirmIdentity()
  } catch (e) {
    return show({ message: signInProblem(e) })
  }
  paused = true
  try {
    await running
    await fb!.eraseAccount()
    dropMeta()
    show({ message: 'Your account and its stored data were deleted. The data on this device is still here.' })
  } catch (e) {
    fail(e)
  } finally {
    paused = false
  }
}

export function startSync() {
  if (!accountsAvailable()) return
  const unsent = () => {
    const meta = noteEdits()
    return !!uid && meta?.uid === uid && unsentShards(meta.recs).length > 0
  }
  let noteTimer: ReturnType<typeof setTimeout> | undefined
  onState(() => {
    clearTimeout(noteTimer)
    noteTimer = setTimeout(() => {
      if (!unsent()) return
      pushTimer ??= setTimeout(() => {
        pushTimer = undefined
        void sync(false)
      }, PUSH_DELAY)
    }, 400)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (unsent()) void sync(false)
    } else if (uid && Date.now() - lastPull > 60_000) void sync(true)
  })
  window.addEventListener('online', () => {
    if (uid) void sync(true)
  })
  setInterval(() => {
    if (uid && document.visibilityState === 'visible' && navigator.onLine) void sync(true)
  }, PULL_EVERY)
  if (readMeta()) {
    noteEdits()
    void openAccounts()
  }
}
