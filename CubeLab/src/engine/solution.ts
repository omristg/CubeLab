import { applyAlg, invertAlg, isF2LSolved, isLLOriented, isSolved, normalize, parseAlg, SOLVED, type State } from './cube'
import { caseState } from './identify'
import type { CubeCase, SetId } from '../data/cases'

const AUF = ['', 'U', "U'", 'U2']

function finishes(set: SetId, state: State): boolean {
  const s = normalize(state)
  if (!isF2LSolved(s) || !isLLOriented(s)) return false
  return set === 'OLL' || AUF.some((u) => isSolved(applyAlg(s, u)))
}

/** The U turn needed before the algorithm, or undefined if the algorithm does not solve the state. */
export function alignment(set: SetId, state: State, alg: string): string | undefined {
  return AUF.find((u) => finishes(set, applyAlg(applyAlg(state, u), alg)))
}

/** The U turn that finishes a PLL after the algorithm ('' when none). */
export function finalTurn(set: SetId, state: State, pre: string, alg: string): string {
  if (set === 'OLL') return ''
  const s = normalize(applyAlg(applyAlg(state, pre), alg))
  return AUF.find((u) => isSolved(applyAlg(s, u))) ?? ''
}

export const stateAfter = (setup: string): State => applyAlg(SOLVED, setup)

/** Error text for a personal algorithm, or undefined when it really solves the case. */
export function algError(c: CubeCase, alg: string): string | undefined {
  try {
    if (!parseAlg(alg).length) return 'Enter an algorithm'
    invertAlg(alg)
    if (alignment(c.set, caseState(c.alg), alg) === undefined) return 'This algorithm does not solve the case'
  } catch (e) {
    return e instanceof Error ? e.message : 'Invalid algorithm'
  }
}
