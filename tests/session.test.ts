import { describe, expect, it } from 'vitest'
import { createSession, current, grade, masteryOf, next, previous, setMastery, setSelected, type Session } from '../src/engine/session'
import { seededRng } from '../src/engine/rng'
import setups from '../src/data/setups.json'

const pool = setups as Record<string, string[]>
const ids = ['OLL-21', 'OLL-26', 'OLL-45', 'OLL-33']
const start = (seed = 1) => { const rng = seededRng(seed); return { rng, s: next(createSession(ids), pool, rng) } }

describe('session', () => {
  it('goes back and forward over identical items', () => {
    let { s, rng } = start()
    for (let i = 0; i < 10; i++) s = next(s, pool, rng)
    const items = s.items
    for (let i = 0; i < 20; i++) s = previous(s)
    expect(s.cursor).toBe(0)
    for (let i = 0; i < 10; i++) { expect(current(s)).toEqual(items[i]); s = next(s, pool, rng) }
    expect(s.items).toEqual(items)
  })
  it('skipping does not change mastery, and spacing still holds', () => {
    let { s, rng } = start()
    for (let i = 0; i < 300; i++) s = next(s, pool, rng)
    expect(s.mastery).toEqual({})
    const seq = s.items.map((i) => i.caseId)
    for (let i = 2; i < seq.length; i++) expect(new Set(seq.slice(i - 2, i + 1)).size).toBe(3)
  })
  it('regrading replaces, locking freezes', () => {
    let { s, rng } = start()
    const id = current(s)!.caseId
    s = grade(s, 'missed', rng)
    expect(masteryOf(s, id).value).toBe(32.5)
    s = grade(s, 'knew', rng)
    expect(masteryOf(s, id).value).toBe(60)
    expect(s.scheduler.retryAt[id]).toBeUndefined()
    s = setMastery(s, id, { value: 80, locked: true })
    s = grade(s, 'missed', rng)
    expect(masteryOf(s, id)).toEqual({ value: 80, locked: true })
  })
  it('varies setups of a case', () => {
    let { s, rng } = start(4)
    for (let i = 0; i < 100; i++) s = next(grade(s, 'knew', rng), pool, rng)
    for (const id of ids) {
      const used = s.items.filter((i) => i.caseId === id).map((i) => i.setup)
      for (let i = 1; i < used.length; i++) expect(used[i]).not.toBe(used[i - 1])
    }
  })
  it('survives JSON and selection changes', () => {
    let { s, rng } = start()
    s = JSON.parse(JSON.stringify(next(grade(s, 'missed', rng), pool, rng))) as Session
    s = setSelected(s, ['PLL-T', 'PLL-Ua', 'PLL-T'])
    for (let i = 0; i < 20; i++) { s = next(s, pool, rng); expect(current(s)!.caseId).toMatch(/PLL/) }
  })
})
