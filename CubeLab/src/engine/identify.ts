import { applyAlg, hasHomeCenters, invertAlg, isF2LSolved, isLLOriented, LL, normalize, ROTATIONS, SOLVED, type State } from './cube'
import { CASES, type SetId } from '../data/cases'

const AUF = ['', 'U', 'U2', "U'"]

/** Signature independent of AUF: which last-layer stickers show the U colour. */
export function ollSignature(s: State): string {
  return AUF.map((u) => {
    const t = applyAlg(s, u)
    return LL.map((i) => (t[i] < 9 ? 1 : 0)).join('')
  }).sort()[0]
}

/** Signature independent of AUF before and after the case. */
export function pllSignature(s: State): string {
  return AUF.flatMap((pre) => {
    const p = applyAlg(SOLVED, pre)
    return AUF.map((post) => {
      const t = applyAlg(s, post)
      return LL.map((i) => String(p[t[i]]).padStart(2, '0')).join('')
    })
  }).sort()[0]
}

/**
 * The state in which the algorithm is applied, held at the angle the algorithm expects.
 * Algorithms with a net rotation finish on a rotated solved cube, so we start from that one.
 */
export function caseState(alg: string): State {
  for (const r of ROTATIONS) {
    const s = applyAlg(applyAlg(SOLVED, r), invertAlg(alg))
    if (hasHomeCenters(s)) return s
  }
  throw new Error(`Impossible algorithm: ${alg}`)
}

const ollIndex = new Map<string, string>()
const pllIndex = new Map<string, string>()
for (const c of CASES) {
  const s = caseState(c.alg)
  if (c.set === 'OLL') ollIndex.set(ollSignature(s), c.id)
  else pllIndex.set(pllSignature(s), c.id)
}

/** Which case of the set is on the cube; undefined when none (or F2L is broken). */
export function identify(set: SetId, state: State): string | undefined {
  const s = normalize(state)
  if (!isF2LSolved(s)) return undefined
  if (set === 'OLL') return ollIndex.get(ollSignature(s))
  return isLLOriented(s) ? pllIndex.get(pllSignature(s)) : undefined
}

/** U turns that make a PLL picture use the same colours as the guide. */
const PICTURE_TURN: Record<string, number> = { 'PLL-Ua': 2 }

/** The case as pictured in the guide. */
export function diagramState(c: { id: string; alg: string }): State {
  const p = applyAlg(SOLVED, AUF[PICTURE_TURN[c.id] ?? 0])
  return caseState(c.alg).map((v) => p[v])
}
