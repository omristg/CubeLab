import { describe, expect, it } from 'vitest'
import { applyAlg, invertAlg, isF2LSolved, isLLOriented, isSolved, normalize, rotateSetup, SOLVED } from '../src/engine/cube'
import { CASES } from '../src/data/cases'
import { caseState, diagramState, identify } from '../src/engine/identify'
import setups from '../src/data/setups.json'

const pool = setups as Record<string, string[]>
const times = (alg: string, n: number) => Array(n).fill(alg).join(' ')
const eq = (a: string, b: string) => expect(applyAlg(SOLVED, a)).toEqual(applyAlg(SOLVED, b))

describe('cube', () => {
  it('matches known identities', () => {
    for (const m of 'UDLRFBudlrfbMESxyz') expect(isSolved(applyAlg(SOLVED, times(m, 4)))).toBe(true)
    expect(isSolved(applyAlg(SOLVED, times("R U R' U'", 6)))).toBe(true)
    expect(isSolved(applyAlg(SOLVED, times("R U", 105)))).toBe(true)
    expect(isSolved(applyAlg(SOLVED, times("R U", 35)))).toBe(false)
    eq('r', 'L x'); eq("M", "L' R x'"); eq('Rw', 'r'); eq('f', 'B z'); eq("E", "U D' y'"); eq('S', "F' B z")
    eq("y R", 'B y'); eq("y' R", "F y'"); eq("R2'", 'R2')
  })
  it('inverts and rejects bad moves', () => {
    const a = "R U2 F' r M' x D2"
    expect(isSolved(applyAlg(applyAlg(SOLVED, a), invertAlg(a)))).toBe(true)
    expect(() => applyAlg(SOLVED, 'Q')).toThrow()
  })
})

describe('cases', () => {
  it('has 57 OLL + 21 PLL', () => {
    expect(CASES.filter((c) => c.set === 'OLL').length).toBe(57)
    expect(CASES.filter((c) => c.set === 'PLL').length).toBe(21)
    expect(new Set(CASES.map((c) => c.id)).size).toBe(78)
  })
  it.each(CASES)('$id algorithm is sound', (c) => {
    const s = caseState(c.alg)
    expect(isF2LSolved(s)).toBe(true)
    expect(identify(c.set, s)).toBe(c.id) // also proves signatures are distinct
    expect(isSolved(normalize(applyAlg(s, c.alg)))).toBe(true)
  })
})

describe('setups', () => {
  it.each(CASES)('$id setups produce the case from every angle', (c) => {
    expect(pool[c.id].length).toBeGreaterThanOrEqual(2)
    expect(new Set(pool[c.id]).size).toBe(pool[c.id].length)
    for (const setup of pool[c.id]) for (let k = 0; k < 4; k++) {
      const moves = rotateSetup(setup.split(' '), k)
      expect(moves.length).toBeLessThanOrEqual(14)
      for (const m of moves) expect(m).toMatch(/^[UDLRFB][2']?$/)
      expect(identify(c.set, applyAlg(SOLVED, moves))).toBe(c.id)
    }
  })
  it('OLL chaining: setups work on an oriented but unpermuted last layer', () => {
    const plls = CASES.filter((c) => c.set === 'PLL')
    for (const c of CASES.filter((c) => c.set === 'OLL')) for (const p of plls) for (const u of ['', 'U', 'U2', "U'"]) {
      const s = applyAlg(applyAlg(SOLVED, u), p.alg)
      // rotate back first, as the solver would hold it
      const start = normalize(s)
      const t = applyAlg(start, pool[c.id][0])
      expect(identify('OLL', t)).toBe(c.id)
      // Solving at the matching angle leaves the last layer oriented again.
      const ok = ['', 'U', 'U2', "U'"].some((a) => {
        const done = normalize(applyAlg(applyAlg(t, a), c.alg))
        return isF2LSolved(done) && isLLOriented(done)
      })
      expect(ok).toBe(true)
    }
  })
})

// Side colours read from the guide's pictures: back, right, front, left.
const GUIDE: Record<string, string> = {
  Ua: 'GOG RGR BBB ORO', Ub: 'GRG ROR BBB OGO', H: 'GBG ROR BGB ORO', Z: 'OBO GRG RGR BOB', E: 'OGR BRG OBR BOG',
  Aa: 'RGR BRO BBG GOO', Ab: 'BGO GRG BBR ROO', Jb: 'RRB OOR OBB GGG', Ja: 'GRR BGG BBR OOO', Ra: 'RGB OBR OOB GRG',
  Rb: 'BRG ROB OBO RGG', T: 'GGR BOG BBR ORO', F: 'GBR BRG BGR OOO', Y: 'BOG RRO BBG RGO', Na: 'GGB OOR GBB ORR',
  Nb: 'BGG ROO BBG RRO', V: 'BRG RGO BBG ROO', Ga: 'GBR BOG BRR OGO', Gb: 'GOR BBG BGR ORO', Gc: 'GRR BOG BGR OBO', Gd: 'GBR BGG BOR ORO',
}
it.each(Object.entries(GUIDE))('PLL %s picture matches the guide', (name, want) => {
  const s = diagramState(CASES.find((c) => c.id === `PLL-${name}`)!)
  // Top rows, read left to right / back to front as seen from above.
  const strips = [[47, 46, 45], [11, 10, 9], [18, 19, 20], [36, 37, 38]]
  expect(strips.map((r) => r.map((i) => 'YRBWOG'[Math.floor(s[i] / 9)]).join('')).join(' ')).toBe(want)
})
