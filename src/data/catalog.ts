import type { SetId } from './cases'

/** What can be practiced. New sets and puzzles are added here and appear across the app. */
export interface SetInfo { id: string; name: string; title: string; start: string; ready: boolean }
export interface PuzzleInfo { id: string; name: string; sets: SetInfo[] }

export const PUZZLES: PuzzleInfo[] = [
  {
    id: '3x3',
    name: '3×3',
    sets: [
      { id: 'F2L', name: 'F2L', title: 'First two layers', start: '', ready: false },
      { id: 'OLL', name: 'OLL', title: 'Orient the last layer', start: 'Start with any oriented last layer. No need to solve PLL between builds.', ready: true },
      { id: 'PLL', name: 'PLL', title: 'Permute the last layer', start: 'Start with a solved cube.', ready: true },
    ],
  },
]
export const SETS = PUZZLES.flatMap((p) => p.sets)
export const isReady = (id: string): id is SetId => SETS.some((s) => s.id === id && s.ready)
export const setInfo = (id: string) => SETS.find((s) => s.id === id)!
