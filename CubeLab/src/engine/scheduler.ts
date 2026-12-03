/**
 * Decides which case comes next. Priority order:
 *  1. Spacing - a case never returns before `minGap` other builds.
 *  2. Ceiling - a case that waited too long is served.
 *  3. Retry   - a missed case comes back soon.
 *  4. Credit  - every case earns credit by weight on each draw and pays 1 when shown, so
 *     shares follow mastery closely, while the order stays random.
 */
import { pickWeighted, type Rng } from './rng'

export interface SchedulerState {
  draw: number
  lastSeen: Record<string, number>
  credit: Record<string, number>
  retryAt: Record<string, number>
}
export interface Candidate { id: string; mastery: number }

export const emptyScheduler = (): SchedulerState => ({ draw: 0, lastSeen: {}, credit: {}, retryAt: {} })

const MAX_WEIGHT = 4.5
const CREDIT_LIMIT = 2
const SHARPNESS = 4

export const clampMastery = (m: number) => (Number.isFinite(m) ? Math.min(100, Math.max(0, m)) : 0)

/** 1 at 100% known, 4.5 at 0% known. */
export const weightOf = (mastery: number) => MAX_WEIGHT - (MAX_WEIGHT - 1) * (clampMastery(mastery) / 100)

/** How many other cases must separate two appearances of the same one. */
export function minGap(n: number): number {
  return n <= 1 ? 0 : n <= 3 ? 1 : n <= 5 ? 2 : 3
}

/** Longest wait before a case is forced to appear. */
export const maxWait = (n: number) => 6 * n

export function drawNext(prev: SchedulerState, cases: readonly Candidate[], rng: Rng): { id: string; state: SchedulerState } {
  if (cases.length === 0) throw new Error('No cases selected')
  const n = cases.length
  const draw = prev.draw + 1
  const credit = { ...prev.credit }
  const retryAt = { ...prev.retryAt }
  const total = cases.reduce((s, c) => s + weightOf(c.mastery), 0)
  for (const c of cases) {
    credit[c.id] = Math.min(CREDIT_LIMIT, (credit[c.id] ?? 0) + weightOf(c.mastery) / total)
  }

  const gap = minGap(n)
  const wait = (id: string) => draw - (prev.lastSeen[id] ?? -Infinity)
  const eligible = cases.filter((c) => wait(c.id) > gap)

  const byWait = (a: Candidate, b: Candidate) => wait(b.id) - wait(a.id)
  const overdue = eligible.filter((c) => Number.isFinite(wait(c.id)) && wait(c.id) >= maxWait(n)).sort(byWait)
  const due = eligible
    .filter((c) => retryAt[c.id] !== undefined && retryAt[c.id] <= draw)
    .sort((a, b) => retryAt[a.id] - retryAt[b.id])

  const id = (
    overdue[0] ??
    due[0] ??
    pickWeighted(eligible, eligible.map((c) => Math.exp(SHARPNESS * credit[c.id])), rng)
  ).id

  credit[id] = Math.max(-CREDIT_LIMIT, credit[id] - 1)
  delete retryAt[id]
  return { id, state: { draw, credit, retryAt, lastSeen: { ...prev.lastSeen, [id]: draw } } }
}

/** After a miss: bring the case back following 2-4 others (fewer when the set is tiny). */
export function scheduleRetry(state: SchedulerState, id: string, n: number, rng: Rng): SchedulerState {
  if (n < 2) return state
  const gap = minGap(n)
  const others = Math.max(gap, Math.min(2 + Math.floor(rng() * 3), n - 1))
  return { ...state, retryAt: { ...state.retryAt, [id]: state.draw + others + 1 } }
}

export function cancelRetry(state: SchedulerState, id: string): SchedulerState {
  const retryAt = { ...state.retryAt }
  delete retryAt[id]
  return { ...state, retryAt }
}

/** A skipped build was not practised, so it does not use up the case's share. */
export function refund(state: SchedulerState, id: string): SchedulerState {
  return { ...state, credit: { ...state.credit, [id]: Math.min(CREDIT_LIMIT, (state.credit[id] ?? 0) + 1) } }
}
