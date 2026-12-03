import { describe, expect, it } from 'vitest'
import { IDLE, inspectionText, interrupt, press, release, type Timer } from '../src/engine/timer'
import { averageOf, bestAverage, formatSolve, formatTime, mean, type Penalty, type Solve } from '../src/engine/solves'
import { scramble333 } from '../src/engine/scramble'
import { seededRng } from '../src/engine/rng'
import { createSession, caseAverage, grade, next, setTime } from '../src/engine/session'
import setups from '../src/data/setups.json'

const s = (ms: number, penalty: Penalty = 'none'): Solve => ({ id: String(ms), ms, scramble: '', at: 0, penalty })

describe('timer', () => {
  it('needs a real hold, starts on release, stops on press, and does not restart by itself', () => {
    let t: Timer = press(IDLE, 0).timer
    expect(release(t, 200)).toEqual(IDLE)
    t = release(t, 400)
    expect(t).toEqual({ phase: 'running', start: 400, penalty: 'none' })
    const stop = press(t, 12945)
    expect(stop.elapsed).toBe(12545)
    expect(press(stop.timer, 13000).timer).toBe(stop.timer) // key repeat
    expect(release(stop.timer, 20000)).toEqual(IDLE)
  })
  it('interruptions keep runs and inspections', () => {
    const run: Timer = { phase: 'running', start: 0, penalty: 'none' }
    expect(interrupt(run)).toBe(run)
    expect(interrupt({ phase: 'holding', since: 0 })).toEqual(IDLE)
    expect(interrupt({ phase: 'holding', since: 5, from: 1 })).toEqual({ phase: 'inspecting', from: 1 })
    expect(interrupt({ phase: 'arming' })).toEqual(IDLE)
  })
  it.each([[14999, 'none'], [15000, 'none'], [15001, '+2'], [17000, '+2'], [17001, 'dnf']] as const)('inspection of %i ms gives %s', (ms, penalty) => {
    let t: Timer = press(IDLE, 0, true).timer
    t = release(t, 100)
    expect(t).toEqual({ phase: 'inspecting', from: 100 })
    t = press(t, 100 + ms - 1000, true).timer
    t = release(t, 100 + ms)
    expect(t).toEqual({ phase: 'running', start: 100 + ms, penalty })
    expect(press(t, 100 + ms + 9000, true)).toMatchObject({ elapsed: 9000, penalty })
  })
  it('a short press during inspection keeps inspecting', () => {
    const t = press({ phase: 'inspecting', from: 0 }, 5000, true).timer
    expect(release(t, 5100)).toEqual({ phase: 'inspecting', from: 0 })
  })
  it('shows the countdown', () => {
    expect([0, 1, 14001, 15001, 17001].map(inspectionText)).toEqual(['15', '15', '1', '+2', 'DNF'])
  })
})

describe('averages', () => {
  it('trims best and worst', () => {
    const five = [10, 12, 11, 30, 9].map((x) => s(x * 1000))
    expect(averageOf(five, 5)).toBe(11000)
    expect(averageOf(five.slice(1), 5)).toBeUndefined()
    expect(mean(five)).toBe(14400)
  })
  it('handles penalties', () => {
    const five = [s(10000), s(11000, '+2'), s(12000), s(9000), s(8000, 'dnf')]
    expect(averageOf(five, 5)).toBeCloseTo(35000 / 3)
    expect(averageOf([...five.slice(1), s(7000, 'dnf')], 5)).toBe(Infinity)
    expect(bestAverage([...five, s(1, 'dnf')], 5)).toBeCloseTo(35000 / 3)
    expect(mean([s(1, 'dnf')])).toBeUndefined()
    expect(formatSolve(s(11000, '+2'))).toBe('13.00+')
  })
  it('formats', () => {
    expect([0, 9999, 59999, 60000, 83456, Infinity, undefined].map((x) => formatTime(x))).toEqual(['0.00', '9.99', '59.99', '1:00.00', '1:23.45', 'DNF', '–'])
    expect(formatTime(12345, 1)).toBe('12.3')
  })
})

it('scrambles have no redundant turns', () => {
  const rng = seededRng(2)
  for (let k = 0; k < 500; k++) {
    const m = scramble333(rng).split(' ')
    expect(m.length).toBe(20)
    const axis = (x: string) => 'URFDLB'.indexOf(x[0]) % 3
    m.forEach((x, i) => {
      expect(x).toMatch(/^[URFDLB][2']?$/)
      if (i) expect(x[0]).not.toBe(m[i - 1][0])
      if (i > 1 && axis(x) === axis(m[i - 1])) expect(x[0]).not.toBe(m[i - 2][0])
    })
  }
})

it('practice times belong to their case and survive grading', () => {
  const rng = seededRng(1)
  let x = next(createSession(['OLL-45', 'OLL-33']), setups as Record<string, string[]>, rng)
  const id = x.items[0].caseId
  x = grade(setTime(x, 1500), 'knew', rng)
  x = next(x, setups as Record<string, string[]>, rng)
  expect(caseAverage(x, id)).toBe(1500)
  expect(caseAverage(x, x.items[1].caseId)).toBeUndefined()
})
