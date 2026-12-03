import { describe, expect, it } from 'vitest'
import { drawNext, emptyScheduler, maxWait, minGap, scheduleRetry, type Candidate } from '../src/engine/scheduler'
import { seededRng } from '../src/engine/rng'

const make = (ms: number[]): Candidate[] => ms.map((mastery, i) => ({ id: 'c' + i, mastery }))
function run(cases: Candidate[], draws: number, seed: number) {
  const rng = seededRng(seed)
  let state = emptyScheduler()
  const out: string[] = []
  for (let i = 0; i < draws; i++) {
    const r = drawNext(state, cases, rng)
    state = r.state
    out.push(r.id)
  }
  return out
}
const count = (a: string[], id: string) => a.filter((x) => x === id).length
function gaps(seq: string[], id: string) {
  const at = seq.flatMap((x, i) => (x === id ? [i] : []))
  return at.slice(1).map((p, i) => p - at[i])
}

describe('scheduler', () => {
  it('respects spacing for every set size and any mastery mix', () => {
    for (let n = 2; n <= 30; n++) for (let seed = 0; seed < 10; seed++) {
      const r = seededRng(seed * 99 + n)
      const cases = make(Array.from({ length: n }, () => r() * 100))
      const seq = run(cases, 1000, seed)
      for (const c of cases) for (const g of gaps(seq, c.id)) expect(g).toBeGreaterThan(minGap(n))
    }
  })
  it('four cases: never repeats, always two others between', () => {
    for (let seed = 0; seed < 200; seed++) {
      const seq = run(make([0, 100, 50, 50]), 200, seed)
      for (let i = 2; i < seq.length; i++) expect(new Set(seq.slice(i - 2, i + 1)).size).toBe(3)
    }
  })
  it('no case starves', () => {
    for (const ms of [[100, 0, 0, 0, 0, 0], Array.from({ length: 57 }, (_, i) => (i ? 0 : 100))]) {
      const cases = make(ms)
      const n = cases.length
      for (let seed = 0; seed < 20; seed++) {
        const seq = run(cases, 5000, seed)
        for (const c of cases) expect(Math.max(seq.indexOf(c.id), ...gaps(seq, c.id))).toBeLessThanOrEqual(maxWait(n) + n)
      }
    }
  })
  it('equal mastery gives equal shares', () => {
    const cases = make(Array(8).fill(50))
    const seq = run(cases, 8000, 1)
    for (const c of cases) expect(Math.abs(count(seq, c.id) - 1000)).toBeLessThan(30)
  })
  it('weak cases appear about 4-5 times more when spacing allows', () => {
    const cases = make([0, 0, 0, ...Array(17).fill(100)])
    const seq = run(cases, 20000, 5)
    const weak = (count(seq, 'c0') + count(seq, 'c1') + count(seq, 'c2')) / 3
    const strong = cases.slice(3).reduce((s, c) => s + count(seq, c.id), 0) / 17
    expect(weak / strong).toBeGreaterThan(4)
    expect(weak / strong).toBeLessThan(5)
  })
  it('order stays unpredictable', () => {
    const seq = run(make(Array(6).fill(50)), 6000, 3)
    const followers = new Set(seq.flatMap((x, i) => (x === 'c0' && seq[i + 1] ? [seq[i + 1]] : [])))
    expect(followers.size).toBe(5)
  })
  it('a missed case returns after 2-4 others', () => {
    for (const n of [4, 6, 12, 57]) for (let seed = 0; seed < 100; seed++) {
      const rng = seededRng(seed)
      const cases = make(Array(n).fill(50))
      let { id, state } = drawNext(emptyScheduler(), cases, rng)
      const missed = id
      state = scheduleRetry(state, missed, n, rng)
      let others = 0
      for (;;) {
        ;({ id, state } = drawNext(state, cases, rng))
        if (id === missed) break
        others++
      }
      expect(others).toBeGreaterThanOrEqual(2)
      expect(others).toBeLessThanOrEqual(4)
    }
  })
  it('handles one case and rejects none', () => {
    expect(run(make([50]), 3, 1)).toEqual(['c0', 'c0', 'c0'])
    expect(() => run([], 1, 1)).toThrow()
  })
})
