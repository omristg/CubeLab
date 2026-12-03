/**
 * Builds src/data/setups.json: short face-turn setups for every OLL/PLL case.
 *
 * Meet in the middle: if sequences A and B leave the F2L pieces in the same places,
 * then A·B⁻¹ disturbs only the last layer. All sequences up to 6 moves are tabulated
 * by F2L placement; 7- and 8-move prefixes are then probed for PLL (up to 14 moves).
 */
import fs from 'node:fs'
import { applyAlg, invertAlg, isSolved, movePerm, normalize, rotateSetup, SOLVED, STICKERS } from '../src/engine/cube'
import { CASES } from '../src/data/cases'
import { identify } from '../src/engine/identify'

const DEPTH = 6
const KEEP = 12
const KEEP_POOL = 600
const FACES = ['U', 'R', 'F', 'D', 'L', 'B']
const MOVES = FACES.flatMap((f) => [f, f + '2', f + "'"])
const face = (m: number) => (m / 3) | 0

// Track every F2L piece by one sticker, numbered 0..23 among stickers of its kind.
const kind = (i: number) => STICKERS[i].pos.filter((v) => v !== 0).length // 3 corner, 2 edge
const homes = [3, 2].map((k) => SOLVED.filter((i) => kind(i) === k))
const tables = homes.map((list) =>
  MOVES.map((m) => Uint8Array.from(list.map((i) => list.indexOf(movePerm(m)[i])))),
)
const pieceStart = (list: number[]) => {
  const seen = new Set<string>()
  const out: number[] = []
  list.forEach((i, n) => {
    const p = STICKERS[i].pos
    if (p[1] === 1 || seen.has(p.join())) return
    seen.add(p.join())
    out.push(n)
  })
  return out
}
const start = [...pieceStart(homes[0]), ...pieceStart(homes[1])] // 4 corners + 8 edges
if (start.length !== 12) throw new Error('piece tracking')

const stack = Array.from({ length: 9 }, () => new Uint8Array(12))
stack[0].set(start)
const path = new Uint8Array(9)

function step(d: number, m: number) {
  const from = stack[d], to = stack[d + 1], c = tables[0][m], e = tables[1][m]
  for (let i = 0; i < 4; i++) to[i] = c[from[i]]
  for (let i = 4; i < 12; i++) to[i] = e[from[i]]
  path[d] = m
}
const key = (s: Uint8Array, o: number) =>
  (s[o] | (s[o + 1] << 5) | (s[o + 2] << 10) | (s[o + 3] << 15) | (s[o + 4] << 20) | (s[o + 5] << 25)) >>> 0
const allowed = (d: number, m: number) => {
  if (d === 0) return face(m) !== 0 // strip AUF
  const a = face(path[d - 1]), b = face(m)
  return a !== b && !(a % 3 === b % 3 && a > b)
}

const CAP = 10_000_000
const SLOTS = 1 << 24
const k1 = new Uint32Array(CAP), k2 = new Uint32Array(CAP)
const next = new Int32Array(CAP), seqs = new Int32Array(CAP)
const head = new Int32Array(SLOTS).fill(-1)
const slot = (a: number, b: number) => (Math.imul(a ^ Math.imul(b, 0x9e3779b1), 0x85ebca6b) >>> 8) & (SLOTS - 1)
let count = 0

// Sequence code in base 19 (0 terminates).
function encode(d: number) {
  let v = 0
  for (let i = d - 1; i >= 0; i--) v = v * 19 + path[i] + 1
  return v
}
function decode(v: number) {
  const out: number[] = []
  while (v) { out.push((v % 19) - 1); v = Math.floor(v / 19) }
  return out
}
const invMove = (m: number) => face(m) * 3 + (2 - (m % 3))

const pools = new Map<string, Map<string, number>>()
const cost = (moves: string[]) =>
  moves.reduce((s, m) => s + 1 + (m[0] === 'B' ? 0.6 : m[0] === 'D' || m[0] === 'L' ? 0.25 : 0), 0)

function worst(pool: Map<string, number>) {
  return [...pool].sort((a, b) => a[1] - b[1])
}
function record(b: number[], sets: ('OLL' | 'PLL')[], depth: number) {
  const a = Array.from(path.subarray(0, depth))
  if (a[depth - 1] === b[b.length - 1]) return // cancels: a shorter pair covers it
  if (a.length && b.length && face(a[depth - 1]) === face(b[b.length - 1])) return
  let moves = [...a, ...b.slice().reverse().map(invMove)].map((m) => MOVES[m])
  // Pick the most comfortable viewing side.
  moves = [0, 1, 2, 3].map((k) => rotateSetup(moves, k)).sort((x, y) => cost(x) - cost(y))[0]
  const state = applyAlg(SOLVED, moves)
  if (isSolved(state)) return
  for (const set of sets) {
    const id = identify(set, state)
    if (!id) continue
    let pool = pools.get(id)
    if (!pool) pools.set(id, (pool = new Map()))
    pool.set(moves.join(' '), cost(moves))
    if (pool.size > KEEP_POOL * 2) pools.set(id, new Map(worst(pool).slice(0, KEEP_POOL)))
  }
}
function probe(d: number, sets: ('OLL' | 'PLL')[]) {
  const s = stack[d], a = key(s, 0), b = key(s, 6)
  for (let i = head[slot(a, b)]; i >= 0; i = next[i]) if (k1[i] === a && k2[i] === b) record(decode(seqs[i]), sets, d)
}

function fill(d: number) {
  if (d > 0) {
    probe(d, ['OLL', 'PLL'])
    const s = stack[d], i = count++
    k1[i] = key(s, 0); k2[i] = key(s, 6); seqs[i] = encode(d)
    const h = slot(k1[i], k2[i])
    next[i] = head[h]; head[h] = i
  }
  if (d === DEPTH) return
  for (let m = 0; m < 18; m++) if (allowed(d, m)) { step(d, m); fill(d + 1) }
}
function extend(d: number) {
  if (d > DEPTH) probe(d, ['PLL'])
  if (d === DEPTH + 2) return
  for (let m = 0; m < 18; m++) {
    if (!allowed(d, m) || (d === 0 && face(m) !== 1 && face(m) !== 3)) continue // y symmetry
    step(d, m)
    extend(d + 1)
  }
}

console.time('table'); fill(0); console.timeEnd('table')
console.log('sequences', count)
console.time('extend'); extend(0); console.timeEnd('extend')

// Setups that are just the displayed algorithm backwards would give the case away.
const FACE_ONLY = /^[UDLRFB]/
const canon = (moves: string[]) => [0, 1, 2, 3].map((k) => rotateSetup(moves, k).join(' ')).sort()[0]
const result: Record<string, string[]> = {}
for (const c of CASES) {
  const inverse = invertAlg(c.alg)
  const spoiler = inverse.every((m) => FACE_ONLY.test(m)) ? canon(inverse) : ''
  const chosen: string[] = []
  const prefixes = new Map<string, number>()
  for (const [s] of worst(pools.get(c.id) ?? new Map())) {
    const moves = s.split(' ')
    if (canon(moves) === spoiler) continue
    const p = moves.slice(0, 3).join(' ') // keep the pool varied
    if ((prefixes.get(p) ?? 0) >= 3) continue
    prefixes.set(p, (prefixes.get(p) ?? 0) + 1)
    chosen.push(s)
    if (chosen.length === KEEP) break
  }
  result[c.id] = chosen
  const lens = chosen.map((s) => s.split(' ').length)
  console.log(c.id, 'pool', pools.get(c.id)?.size ?? 0, 'kept', chosen.length, 'len', Math.min(...lens), '-', Math.max(...lens))
  for (const s of chosen) if (identify(c.set, normalize(applyAlg(SOLVED, s))) !== c.id) throw new Error(c.id)
}
fs.writeFileSync(new URL('../src/data/setups.json', import.meta.url), JSON.stringify(result, null, 1) + '\n')
