export type Rng = () => number

/** Small deterministic generator (mulberry32), used by tests and simulations. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function pickWeighted<T>(items: readonly T[], weights: readonly number[], rng: Rng): T {
  let x = rng() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < items.length; i++) if ((x -= weights[i]) < 0) return items[i]
  return items[items.length - 1]
}
