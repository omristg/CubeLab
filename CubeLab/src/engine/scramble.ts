import type { Rng } from './rng'

const FACES = ['U', 'R', 'F', 'D', 'L', 'B']

/** Random-move 3x3 scramble without redundant turns (no R R, no R L R). */
export function scramble333(rng: Rng, length = 20): string {
  const out: string[] = []
  let a = -1
  let b = -1
  while (out.length < length) {
    const f = Math.floor(rng() * 6)
    if (f === a || (f === b && f % 3 === a % 3)) continue
    out.push(FACES[f] + ['', '2', "'"][Math.floor(rng() * 3)])
    b = a
    a = f
  }
  return out.join(' ')
}
