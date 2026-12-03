/**
 * Sticker-level 3x3 model. Stickers are indexed U, R, F, D, L, B (9 each, reading order).
 * A state maps position -> home index of the sticker currently there.
 */
export type State = readonly number[]
type Vec = [number, number, number]

// For each face: outward normal, direction of reading columns, direction of reading rows.
const FACES: [Vec, Vec, Vec][] = [
  [[0, 1, 0], [1, 0, 0], [0, 0, 1]], // U
  [[1, 0, 0], [0, 0, -1], [0, -1, 0]], // R
  [[0, 0, 1], [1, 0, 0], [0, -1, 0]], // F
  [[0, -1, 0], [1, 0, 0], [0, 0, -1]], // D
  [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], // L
  [[0, 0, -1], [-1, 0, 0], [0, -1, 0]], // B
]

interface Sticker { pos: Vec; normal: Vec }
export const STICKERS: Sticker[] = FACES.flatMap(([n, c, r]) =>
  Array.from({ length: 9 }, (_, i) => {
    const col = (i % 3) - 1
    const row = Math.floor(i / 3) - 1
    return { pos: n.map((v, a) => v + c[a] * col + r[a] * row) as Vec, normal: n }
  }),
)
const keyOf = (p: Vec, n: Vec) => [...p, ...n].map((v) => v + 0).join()
const INDEX = new Map(STICKERS.map((s, i) => [keyOf(s.pos, s.normal), i]))

// Clockwise quarter turn seen from the positive end of the axis.
const rotate = ([x, y, z]: Vec, axis: number): Vec =>
  axis === 0 ? [x, z, 0 - y] : axis === 1 ? [0 - z, y, x] : [y, 0 - x, z]

/** axis, affected layers, quarter turns (clockwise from positive end) */
const BASE: Record<string, [number, number[], number]> = {
  R: [0, [1], 1], L: [0, [-1], 3], M: [0, [0], 3], x: [0, [-1, 0, 1], 1],
  U: [1, [1], 1], D: [1, [-1], 3], E: [1, [0], 3], y: [1, [-1, 0, 1], 1],
  F: [2, [1], 1], B: [2, [-1], 3], S: [2, [0], 1], z: [2, [-1, 0, 1], 1],
  r: [0, [0, 1], 1], l: [0, [-1, 0], 3], u: [1, [0, 1], 1],
  d: [1, [-1, 0], 3], f: [2, [0, 1], 1], b: [2, [-1, 0], 3],
}

const cache = new Map<string, number[]>()

/** Permutation for one move: sticker at i goes to result[i]. */
export function movePerm(move: string): number[] {
  const hit = cache.get(move)
  if (hit) return hit
  const m = /^([UDLRFB]w|[UDLRFBudlrfbMESxyz])([23]?)('?)$/.exec(move)
  if (!m) throw new Error(`Invalid move: "${move}"`)
  const name = m[1].endsWith('w') ? m[1][0].toLowerCase() : m[1]
  const [axis, layers, dir] = BASE[name]
  const amount = Number(m[2] || 1) * (m[3] ? 3 : 1)
  const turns = (dir * amount) % 4
  const perm = STICKERS.map((s, i) => {
    if (!layers.includes(s.pos[axis])) return i
    let p = s.pos
    let n = s.normal
    for (let t = 0; t < turns; t++) {
      p = rotate(p, axis)
      n = rotate(n, axis)
    }
    return INDEX.get(keyOf(p, n))!
  })
  cache.set(move, perm)
  return perm
}

export const SOLVED: State = Array.from({ length: 54 }, (_, i) => i)

export function parseAlg(alg: string): string[] {
  return alg.replace(/[’‘`]/g, "'").replace(/[()[\]]/g, ' ').trim().split(/\s+/).filter(Boolean)
}

export function applyAlg(state: State, alg: string | string[]): State {
  let s = state as number[]
  for (const move of typeof alg === 'string' ? parseAlg(alg) : alg) {
    const perm = movePerm(move)
    const next = new Array<number>(54)
    for (let i = 0; i < 54; i++) next[perm[i]] = s[i]
    s = next
  }
  return s
}

export function invertAlg(alg: string | string[]): string[] {
  return (typeof alg === 'string' ? parseAlg(alg) : alg)
    .slice()
    .reverse()
    .map((m) => (m.endsWith("'") ? m.slice(0, -1) : /[23]$/.test(m) ? (m.endsWith('2') ? m : m.slice(0, -1)) : m + "'"))
}

const Y_CYCLE: Record<string, string> = { R: 'B', B: 'L', L: 'F', F: 'R', U: 'U', D: 'D' }

/**
 * The same face-turn sequence viewed from another side (y^k conjugate).
 * Gives the same case at another angle without extra moves.
 */
export function rotateSetup(moves: string[], k: number): string[] {
  let out = moves
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) out = out.map((m) => Y_CYCLE[m[0]] + m.slice(1))
  return out
}

export const ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((a) => ['', 'y', 'y2', "y'"].map((b) => `${a} ${b}`))
const CENTERS = [4, 13, 22, 31, 40, 49]
export const hasHomeCenters = (s: State) => CENTERS.every((c) => s[c] === c)

/** Undo any whole-cube rotation so that the centers are home. */
export function normalize(state: State): State {
  for (const r of ROTATIONS) {
    const s = applyAlg(state, r)
    if (hasHomeCenters(s)) return s
  }
  throw new Error('Impossible center arrangement')
}

/** Positions belonging to the last layer: the U face and the top row of each side. */
export const LL: number[] = STICKERS.flatMap((s, i) => (s.pos[1] === 1 ? [i] : []))
const F2L = SOLVED.filter((i) => !LL.includes(i))
export const isF2LSolved = (s: State) => F2L.every((i) => s[i] === i)
export const isLLOriented = (s: State) => LL.every((i) => i >= 9 || s[i] < 9)
export const isSolved = (s: State) => s.every((v, i) => v === i)
