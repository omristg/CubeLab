import { useSyncExternalStore } from 'react'
import { CASES, caseById, type Grouping, type SetId } from './data/cases'
import setups from './data/setups.json'
import { createSession, current, grade, next, previous, setMastery, setSelected, setTime, type Session, type SetupPool } from './engine/session'
import { cleanLibrary, type LibraryItem } from './engine/library'
import { algError } from './engine/solution'
import { scramble333 } from './engine/scramble'
import type { Penalty, Solve } from './engine/solves'
import type { Grade, Mastery } from './engine/mastery'

export interface Preset { id: string; name: string; set: SetId; ids: string[] }
export interface Prefs {
  showPicture: boolean
  showName: boolean
  autoNext: boolean
  practiceTimer: boolean
  inspection: boolean
  grouping: Grouping
}
export interface Solving { solves: Solve[]; scrambles: string[]; cursor: number }
export interface AppState {
  /** Practice of one case on its own. Lasts until the screen is left and is never saved. */
  solo?: { id: string; session: Session }
  prefsVersion: number
  set: SetId
  sessions: Record<SetId, Session>
  presets: Preset[]
  solving: Solving
  library: LibraryItem[]
  algs: Record<string, string>
  prefs: Prefs
}

// All sites on one github.io account share storage, so the key must be unique to this app.
const KEY = 'cubelab:state:v1'
/** Raised when defaults change, so saved preferences start from the new ones. */
const PREFS_VERSION = 2
const POOL = setups as SetupPool
const rng = Math.random

const initial = (): AppState => ({
  prefsVersion: PREFS_VERSION,
  set: 'OLL',
  sessions: { OLL: createSession([]), PLL: createSession([]) },
  presets: [],
  solving: { solves: [], scrambles: [], cursor: 0 },
  library: [],
  algs: {},
  prefs: { showPicture: false, showName: false, autoNext: true, practiceTimer: true, inspection: false, grouping: 'academy' },
})

const SETUP = /^[UDLRFB][2']?( [UDLRFB][2']?)*$/
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const list = (v: unknown): any[] => (Array.isArray(v) ? v : [])
const number = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)

function cleanSession(raw: unknown, set: SetId): Session {
  const base = createSession([])
  if (!isObject(raw)) return base
  const ok = (id: unknown) => CASES.some((c) => c.id === id && c.set === set)
  const items = list(raw.items).filter((i) => ok(i?.caseId) && typeof i.setup === 'string' && SETUP.test(i.setup))
  const mastery: Record<string, Mastery> = {}
  if (isObject(raw.mastery)) {
    for (const [id, m] of Object.entries(raw.mastery)) {
      if (ok(id) && isObject(m)) mastery[id] = { value: Math.min(100, Math.max(0, number(m.value, 50))), locked: m.locked === true }
    }
  }
  const s = isObject(raw.scheduler) ? raw.scheduler : {}
  const numbers = (v: unknown) =>
    Object.fromEntries(Object.entries(isObject(v) ? v : {}).filter(([id, n]) => ok(id) && Number.isFinite(n))) as Record<string, number>
  return {
    selected: [...new Set<string>(list(raw.selected).filter(ok))],
    mastery,
    items,
    cursor: Math.min(items.length - 1, Math.max(items.length ? 0 : -1, Math.floor(number(raw.cursor, items.length - 1)))),
    scheduler: { draw: number(s.draw, 0), lastSeen: numbers(s.lastSeen), credit: numbers(s.credit), retryAt: numbers(s.retryAt) },
  }
}

/** Saved data from this device or a backup, reduced to what the app can safely use. */
export function cleanState(raw: unknown): AppState {
  const base = initial()
  if (!isObject(raw) || !isObject(raw.sessions)) return base
  const prefs = { ...base.prefs }
  if (raw.prefsVersion === PREFS_VERSION && isObject(raw.prefs)) {
    for (const k of ['showPicture', 'showName', 'autoNext', 'practiceTimer', 'inspection'] as const) {
      if (typeof raw.prefs[k] === 'boolean') prefs[k] = raw.prefs[k]
    }
    if (raw.prefs.grouping === 'classic') prefs.grouping = 'classic'
  }
  const solvingRaw = isObject(raw.solving) ? raw.solving : {}
  const scrambles: string[] = list(solvingRaw.scrambles).filter((s) => typeof s === 'string' && SETUP.test(s))
  return {
    prefsVersion: PREFS_VERSION,
    set: raw.set === 'PLL' ? 'PLL' : 'OLL',
    prefs,
    sessions: { OLL: cleanSession(raw.sessions.OLL, 'OLL'), PLL: cleanSession(raw.sessions.PLL, 'PLL') },
    presets: list(raw.presets).filter((p) => isObject(p) && typeof p.id === 'string' && typeof p.name === 'string' && (p.set === 'OLL' || p.set === 'PLL'))
      .map((p) => ({ id: p.id, name: p.name, set: p.set, ids: list(p.ids).filter((id) => CASES.some((c) => c.id === id && c.set === p.set)) })),
    algs: Object.fromEntries(Object.entries(isObject(raw.algs) ? raw.algs : {}).filter(([id, a]) => {
      const c = caseById(id)
      return c && typeof a === 'string' && !algError(c, a)
    })) as Record<string, string>,
    solving: {
      scrambles,
      cursor: Math.max(0, Math.min(scrambles.length - 1, Math.floor(number(solvingRaw.cursor, 0)))),
      solves: list(solvingRaw.solves)
        .filter((s) => isObject(s) && typeof s.id === 'string' && Number.isFinite(s.ms))
        .map((s) => ({ id: s.id, ms: s.ms, scramble: String(s.scramble ?? ''), at: number(s.at, 0), penalty: s.penalty === '+2' || s.penalty === 'dnf' ? s.penalty : 'none' })),
    },
    library: cleanLibrary(raw.library),
  }
}

function load(): AppState {
  try {
    return cleanState(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return initial()
  }
}

let state = load()
/** The text last written or read, to notice changes made in another tab. */
let saved = readSaved()
const listeners = new Set<() => void>()

function readSaved() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
export const hasSavedState = () => readSaved() !== null
/** Takes over what another tab saved. */
export function reloadState() {
  const now = readSaved()
  if (now === saved || now === null) return
  saved = now
  state = { ...load(), solo: state.solo }
  listeners.forEach((l) => l())
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) reloadState()
  })
}

function update(patch: Partial<AppState>) {
  state = { ...state, ...patch }
  try {
    const text = JSON.stringify({ ...state, solo: undefined })
    localStorage.setItem(KEY, text)
    saved = text
  } catch {
    // Storage full or blocked: keep working in memory.
  }
  listeners.forEach((l) => l())
}

const session = (fn: (s: Session) => Session, set = state.set) =>
  update({ sessions: { ...state.sessions, [set]: fn(state.sessions[set]) } })

/** Changes the builds on screen: those of the one case, or of the whole selection. Ratings are shared. */
function builds(fn: (s: Session) => Session) {
  const { solo } = state
  if (!solo) return session(fn)
  const { set } = caseById(solo.id)
  const main = state.sessions[set]
  const next = fn({ ...solo.session, mastery: main.mastery })
  update({ solo: { ...solo, session: next }, sessions: { ...state.sessions, [set]: { ...main, mastery: next.mastery } } })
}

export const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const getState = () => state
export const replaceState = (s: AppState) => update(s)
export const useApp = () => useSyncExternalStore(subscribe, () => state)

const advance = (s: Session) => (s.selected.length ? next(s, POOL, rng) : s)

const SCRAMBLE_HISTORY = 50
const solving = (patch: Partial<Solving>) => update({ solving: { ...state.solving, ...patch } })

function nextScramble() {
  const { scrambles, cursor } = state.solving
  if (cursor < scrambles.length - 1) return solving({ cursor: cursor + 1 })
  const list = [...scrambles, scramble333(rng)].slice(-SCRAMBLE_HISTORY)
  solving({ scrambles: list, cursor: list.length - 1 })
}
const editSolve = (id: string, fn: (s: Solve) => Solve) =>
  solving({ solves: state.solving.solves.map((s) => (s.id === id ? fn(s) : s)) })

export const actions = {
  saveItem: (item: LibraryItem) =>
    update({ library: state.library.some((i) => i.id === item.id) ? state.library.map((i) => (i.id === item.id ? item : i)) : [item, ...state.library] }),
  deleteItem: (id: string) => update({ library: state.library.filter((i) => i.id !== id) }),
  nextScramble,
  previousScramble: () => solving({ cursor: Math.max(0, state.solving.cursor - 1) }),
  addSolve: (ms: number, penalty: Penalty = 'none') => {
    const { solves, scrambles, cursor } = state.solving
    solving({ solves: [...solves, { id: crypto.randomUUID(), ms: Math.round(ms), scramble: scrambles[cursor], at: Date.now(), penalty }] })
    nextScramble()
  },
  setPenalty: (id: string, penalty: Penalty) => editSolve(id, (s) => ({ ...s, penalty })),
  deleteSolve: (id: string) => solving({ solves: state.solving.solves.filter((s) => s.id !== id) }),
  clearSolves: () => solving({ solves: [] }),
  enterSolo: (id: string) => update({ solo: { id, session: next(createSession([id], state.sessions[caseById(id).set].mastery), POOL, rng) } }),
  leaveSolo: () => update({ solo: undefined }),
  setItemTime: (ms: number) => builds((s) => setTime(s, Math.round(ms))),
  setSet: (set: SetId) => update({ set }),
  select: (ids: string[]) => session((s) => setSelected(s, ids)),
  /** Make sure there is a build on screen that belongs to the current selection. */
  ensureItem: () =>
    session((s) => {
      const item = current(s)
      const stale = item && s.cursor === s.items.length - 1 && !item.grade && !s.selected.includes(item.caseId)
      return !item || stale ? advance(s) : s
    }),
  next: () => builds(advance),
  previous: () => builds(previous),
  grade: (g: Grade) =>
    builds((s) => {
      const graded = grade(s, g, rng)
      return state.prefs.autoNext ? advance(graded) : graded
    }),
  setMastery: (id: string, m: Partial<Mastery>) => session((s) => setMastery(s, id, m), caseById(id).set),
  setAlg: (id: string, alg: string | undefined) => {
    const algs = { ...state.algs }
    if (alg) algs[id] = alg
    else delete algs[id]
    update({ algs })
  },
  setPref: (p: Partial<Prefs>) => update({ prefs: { ...state.prefs, ...p } }),
  savePreset: (name: string) =>
    update({
      presets: [
        ...state.presets.filter((p) => p.set !== state.set || p.name !== name),
        { id: crypto.randomUUID(), name, set: state.set, ids: state.sessions[state.set].selected },
      ],
    }),
  deletePreset: (id: string) => update({ presets: state.presets.filter((p) => p.id !== id) }),
}

export { caseById }
export const algOf = (s: AppState, id: string) => s.algs[id] ?? caseById(id).alg
