import { expect, it } from 'vitest'
import { CASES } from '../src/data/cases'
import setups from '../src/data/setups.json'
import { rotateSetup, applyAlg, isSolved, normalize } from '../src/engine/cube'
import { algError, alignment, finalTurn, stateAfter } from '../src/engine/solution'

it.each(CASES)('$id: shown solution solves every setup', (c) => {
  for (const setup of (setups as Record<string, string[]>)[c.id]) for (let k = 0; k < 4; k++) {
    const s = stateAfter(rotateSetup(setup.split(' '), k).join(' '))
    const pre = alignment(c.set, s, c.alg)
    expect(pre).toBeDefined()
    if (c.set === 'PLL') {
      const end = normalize(applyAlg(applyAlg(s, pre!), c.alg))
      expect(isSolved(applyAlg(end, finalTurn(c.set, s, pre!, c.alg)))).toBe(true)
    }
  }
})
it('validates personal algorithms', () => {
  const c = CASES.find((x) => x.id === 'OLL-27')!
  expect(algError(c, c.alg)).toBeUndefined()
  expect(algError(c, "L' U' L U' L' U2 L")).toBeDefined() // Antisune
  expect(algError(c, 'R U Q')).toMatch(/Invalid/)
  expect(algError(c, '')).toBeDefined()
})
