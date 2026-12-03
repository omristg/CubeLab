/** Hold-to-start timer as a pure state machine; times are in milliseconds. */
import type { Penalty } from './solves'

export type Timer =
  | { phase: 'idle' }
  /** Pressed, inspection begins on release. */
  | { phase: 'arming' }
  | { phase: 'inspecting'; from: number }
  | { phase: 'holding'; since: number; from?: number }
  | { phase: 'running'; start: number; penalty: Penalty }
  /** Stopped by a press that has not been released yet. */
  | { phase: 'stopped' }

export const HOLD_MS = 300
export const INSPECTION_MS = 15000
export const IDLE: Timer = { phase: 'idle' }

export const isReady = (t: Timer, now: number) => t.phase === 'holding' && now - t.since >= HOLD_MS

/** Competition rule: up to 15 s is fine, up to 17 s costs 2 s, later is a DNF. */
export const inspectionPenalty = (ms: number): Penalty => (ms <= INSPECTION_MS ? 'none' : ms <= INSPECTION_MS + 2000 ? '+2' : 'dnf')

/** What the inspection clock shows. */
export function inspectionText(ms: number): string {
  const p = inspectionPenalty(ms)
  return p === 'none' ? String(Math.ceil((INSPECTION_MS - ms) / 1000)) : p === '+2' ? '+2' : 'DNF'
}

export function press(t: Timer, now: number, inspection = false): { timer: Timer; elapsed?: number; penalty?: Penalty } {
  if (t.phase === 'running') return { timer: { phase: 'stopped' }, elapsed: now - t.start, penalty: t.penalty }
  if (t.phase === 'idle') return { timer: inspection ? { phase: 'arming' } : { phase: 'holding', since: now } }
  if (t.phase === 'inspecting') return { timer: { phase: 'holding', since: now, from: t.from } }
  return { timer: t }
}

export function release(t: Timer, now: number): Timer {
  if (t.phase === 'arming') return { phase: 'inspecting', from: now }
  if (t.phase === 'holding') {
    if (isReady(t, now)) return { phase: 'running', start: now, penalty: t.from === undefined ? 'none' : inspectionPenalty(now - t.from) }
    return interrupt(t)
  }
  return t.phase === 'stopped' ? IDLE : t
}

/** The press was lost (focus, gesture): undo the hold, keep a run or an inspection going. */
export function interrupt(t: Timer): Timer {
  if (t.phase === 'holding') return t.from === undefined ? IDLE : { phase: 'inspecting', from: t.from }
  return t.phase === 'running' || t.phase === 'inspecting' ? t : IDLE
}
