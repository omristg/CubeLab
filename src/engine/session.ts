/** A practice session: real back/forward history over the scheduler. Plain JSON, immutable. */
import { rotateSetup } from './cube'
import { applyGrade, DEFAULT_MASTERY, type Grade, type Mastery } from './mastery'
import { cancelRetry, drawNext, emptyScheduler, refund, scheduleRetry, type SchedulerState } from './scheduler'
import type { Rng } from './rng'

export interface PracticeItem {
  caseId: string
  setup: string
  grade?: Grade
  /** Mastery before grading, so that changing a grade replaces it instead of stacking. */
  before?: Mastery
  skipped?: boolean
  /** Solve time in milliseconds, when timed. */
  ms?: number
}
export interface Session {
  selected: string[]
  mastery: Record<string, Mastery>
  scheduler: SchedulerState
  items: PracticeItem[]
  cursor: number
}
export type SetupPool = Record<string, string[]>

const HISTORY_LIMIT = 500

export const createSession = (selected: string[], mastery: Record<string, Mastery> = {}): Session => ({
  selected: [...new Set(selected)], mastery, scheduler: emptyScheduler(), items: [], cursor: -1,
})

export const masteryOf = (s: Session, id: string): Mastery => s.mastery[id] ?? DEFAULT_MASTERY
export const current = (s: Session): PracticeItem | undefined => s.items[s.cursor]

function chooseSetup(s: Session, id: string, pool: SetupPool, rng: Rng): string {
  const base = pool[id]
  if (!base?.length) throw new Error(`No setups for ${id}`)
  const all = base.flatMap((b) => [0, 1, 2, 3].map((k) => rotateSetup(b.split(' '), k).join(' ')))
  // Avoid the setups this case used recently, at any angle.
  const used = s.items.filter((i) => i.caseId === id).slice(-Math.min(base.length - 1, 6)).map((i) => i.setup)
  const blocked = new Set(used.flatMap((u) => [0, 1, 2, 3].map((k) => rotateSetup(u.split(' '), k).join(' '))))
  const fresh = base.length > 1 ? all.filter((x) => !blocked.has(x)) : all
  const from = fresh.length ? fresh : all
  return from[Math.floor(rng() * from.length)]
}

export function next(s: Session, pool: SetupPool, rng: Rng): Session {
  if (s.cursor < s.items.length - 1) return { ...s, cursor: s.cursor + 1 }
  let scheduler = s.scheduler
  let items = s.items
  const last = items[items.length - 1]
  if (last && !last.grade && !last.skipped) {
    scheduler = refund(scheduler, last.caseId)
    items = [...items.slice(0, -1), { ...last, skipped: true }]
  }
  const candidates = s.selected.map((id) => ({ id, mastery: masteryOf(s, id).value }))
  const drawn = drawNext(scheduler, candidates, rng)
  const item = { caseId: drawn.id, setup: chooseSetup(s, drawn.id, pool, rng) }
  items = [...items, item].slice(-HISTORY_LIMIT)
  return { ...s, scheduler: drawn.state, items, cursor: items.length - 1 }
}

export const previous = (s: Session): Session => (s.cursor > 0 ? { ...s, cursor: s.cursor - 1 } : s)

export function grade(s: Session, g: Grade, rng: Rng): Session {
  const item = current(s)
  if (!item) return s
  const id = item.caseId
  // A correction is undone only if nothing newer already changed this case.
  const newer = s.items.slice(s.cursor + 1).some((i) => i.caseId === id && i.grade)
  if (newer && item.grade) return s
  const now = masteryOf(s, id)
  const before = item.grade && item.before ? { ...item.before, locked: now.locked } : now
  const items = s.items.slice()
  items[s.cursor] = { ...item, grade: g, before, skipped: false }
  let scheduler = cancelRetry(s.scheduler, id)
  if (g === 'missed') scheduler = scheduleRetry(scheduler, id, s.selected.length, rng)
  const value = now.locked ? now : applyGrade(before, g)
  return { ...s, items, scheduler, mastery: { ...s.mastery, [id]: value } }
}

export const setTime = (s: Session, ms: number): Session =>
  s.items[s.cursor] ? { ...s, items: s.items.map((i, n) => (n === s.cursor ? { ...i, ms } : i)) } : s

/** Average of the recent timed builds of a case. */
export function caseAverage(s: Session, id: string, last = 12): number | undefined {
  const t = s.items.flatMap((i) => (i.caseId === id && i.ms !== undefined ? [i.ms] : [])).slice(-last)
  return t.length ? t.reduce((a, b) => a + b, 0) / t.length : undefined
}

/** Manual percentage and/or lock. */
export function setMastery(s: Session, id: string, m: Partial<Mastery>): Session {
  const merged = { ...masteryOf(s, id), ...m }
  return { ...s, mastery: { ...s.mastery, [id]: { ...merged, value: Math.min(100, Math.max(0, merged.value)) } } }
}

/** Change the selection mid-session; history is kept. */
export const setSelected = (s: Session, selected: string[]): Session => ({ ...s, selected: [...new Set(selected)] })
