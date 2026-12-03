import { clampMastery } from './scheduler'

export type Grade = 'missed' | 'hesitated' | 'knew'
export interface Mastery { value: number; locked: boolean }

export const DEFAULT_MASTERY: Mastery = { value: 50, locked: false }

export function applyGrade(m: Mastery, grade: Grade): Mastery {
  if (m.locked) return m
  const v = m.value
  const next = grade === 'missed' ? v * 0.65 : grade === 'hesitated' ? v + (50 - v) * 0.15 : v + (100 - v) * 0.2
  return { ...m, value: Math.round(clampMastery(next) * 10) / 10 }
}
