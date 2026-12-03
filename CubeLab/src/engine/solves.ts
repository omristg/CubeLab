export type Penalty = 'none' | '+2' | 'dnf'
export interface Solve { id: string; ms: number; scramble: string; at: number; penalty: Penalty }

/** Milliseconds including penalty; Infinity for DNF. */
export const result = (s: Solve) => (s.penalty === 'dnf' ? Infinity : s.ms + (s.penalty === '+2' ? 2000 : 0))

/** Average of the last n: best and worst removed. undefined when there are too few, Infinity for DNF. */
export function averageOf(solves: readonly Solve[], n: number, end = solves.length): number | undefined {
  if (end < n) return undefined
  const times = solves.slice(end - n, end).map(result).sort((a, b) => a - b).slice(1, -1)
  return times.reduce((a, b) => a + b, 0) / times.length
}

export function bestAverage(solves: readonly Solve[], n: number): number | undefined {
  let best: number | undefined
  for (let end = n; end <= solves.length; end++) {
    const v = averageOf(solves, n, end)!
    if (best === undefined || v < best) best = v
  }
  return best
}

export function mean(solves: readonly Solve[]): number | undefined {
  const ok = solves.map(result).filter(Number.isFinite)
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : undefined
}

export function formatTime(ms: number | undefined, decimals = 2): string {
  if (ms === undefined) return '–'
  if (!Number.isFinite(ms)) return 'DNF'
  const unit = 10 ** (3 - decimals)
  const t = Math.floor(ms / unit) // truncated, like official timers
  const perSecond = 10 ** decimals
  const total = Math.floor(t / perSecond)
  const frac = String(t % perSecond).padStart(decimals, '0')
  const m = Math.floor(total / 60)
  return m ? `${m}:${String(total % 60).padStart(2, '0')}.${frac}` : `${total}.${frac}`
}

export const formatSolve = (s: Solve) =>
  s.penalty === 'dnf' ? 'DNF' : formatTime(result(s)) + (s.penalty === '+2' ? '+' : '')
