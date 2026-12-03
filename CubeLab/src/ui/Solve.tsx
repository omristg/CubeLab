import { useEffect, useMemo, useState } from 'react'
import { inspectionPenalty, inspectionText } from '../engine/timer'
import { averageOf, bestAverage, formatSolve, formatTime, mean, result, type Penalty } from '../engine/solves'
import { stateAfter } from '../engine/solution'
import { actions, useApp } from '../store'
import { CubeNet } from './CubeNet'
import { useTimer } from './useTimer'

const PAGE = 100

export function Solve() {
  const app = useApp()
  const { solves, scrambles, cursor } = app.solving
  const scramble = scrambles[cursor]
  const timer = useTimer(actions.addSolve, { enabled: !!scramble, inspection: app.prefs.inspection })
  const [confirmClear, setConfirmClear] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const last = solves[solves.length - 1]

  useEffect(() => {
    if (!scramble) actions.nextScramble()
  }, [scramble])

  const stats = useMemo(() => {
    const times = solves.map(result)
    return [
      ['Single', times[times.length - 1], times.length ? Math.min(...times) : undefined],
      ['ao5', averageOf(solves, 5), bestAverage(solves, 5)],
      ['ao12', averageOf(solves, 12), bestAverage(solves, 12)],
    ] as [string, number | undefined, number | undefined][]
  }, [solves])

  if (!scramble) return null
  const busy = timer.phase === 'running'
  const inspected = timer.inspected
  const shownTime = inspected !== undefined ? inspectionText(inspected) : busy || timer.phase !== 'idle' ? formatTime(busy ? timer.ms : 0, busy ? 1 : 2) : last ? formatSolve(last) : '0.00'
  const toggle = (p: Penalty) => last && actions.setPenalty(last.id, last.penalty === p ? 'none' : p)

  return (
    <main className="practice">
      <section className={busy ? 'stage busy' : 'stage'}>
        <div className="setup dim">
          <p className="muted">Scramble with white up, green front.</p>
          <p className="moves solve-moves" aria-label="Scramble">{scramble.split(' ').map((m, i) => <span key={i}>{m}</span>)}</p>
          <div className="row center">
            <button disabled={cursor === 0} onClick={actions.previousScramble}>← Previous</button>
            <button onClick={actions.nextScramble}>Next →</button>
          </div>
        </div>
        <div className={`pad big ${timer.phase}${inspected !== undefined && (inspected > 8000 || inspectionPenalty(inspected) !== 'none') ? ' late' : ''}`} {...timer.pad}>
          <span className="time" role="timer">{shownTime}</span>
          <span className="muted dim">{timer.phase === 'ready' ? 'Release to start' : timer.phase === 'inspecting' ? 'Inspecting. Hold space to start, Esc to cancel' : app.prefs.inspection ? 'Press space, or tap here, to inspect' : 'Hold space, or press and hold here'}</span>
        </div>
        <div className="row center dim last-actions">
          <button disabled={!last} aria-pressed={last?.penalty === '+2'} onClick={() => toggle('+2')}>+2</button>
          <button disabled={!last} aria-pressed={last?.penalty === 'dnf'} onClick={() => toggle('dnf')}>DNF</button>
          <button disabled={!last} onClick={() => last && actions.deleteSolve(last.id)}>Delete last</button>
          <label className="check"><input type="checkbox" checked={app.prefs.inspection} onChange={(e) => { actions.setPref({ inspection: e.target.checked }); e.target.blur() }} /> 15 s inspection</label>
        </div>
      </section>

      <aside className={busy ? 'dim-aside' : undefined}>
        <CubeNet state={stateAfter(scramble)} />
        <table className="stats">
          <thead><tr><th /><th scope="col">Current</th><th scope="col">Best</th></tr></thead>
          <tbody>{stats.map(([name, now, best]) => <tr key={name}><th scope="row">{name}</th><td>{formatTime(now)}</td><td>{formatTime(best)}</td></tr>)}</tbody>
        </table>
        <header className="row between">
          <h2>{solves.length} {solves.length === 1 ? 'solve' : 'solves'}</h2>
          <span className="muted">mean {formatTime(mean(solves))}</span>
        </header>
        <ol className="list times">
          {solves.slice(-shown).reverse().map((s, i) => (
            <li key={s.id} className="row" title={s.scramble}>
              <span className="muted num">{solves.length - i}</span>
              <strong>{formatSolve(s)}</strong>
              <button className="link" aria-label={`Delete solve ${solves.length - i}`} onClick={() => actions.deleteSolve(s.id)}>✕</button>
            </li>
          ))}
        </ol>
        {solves.length > shown && <button onClick={() => setShown(shown + PAGE)}>Show more</button>}
        {solves.length > 0 && (confirmClear ? (
          <div className="row">
            <button onClick={() => { actions.clearSolves(); setConfirmClear(false) }}>Delete all {solves.length}</button>
            <button onClick={() => setConfirmClear(false)}>Cancel</button>
          </div>
        ) : <button className="link" onClick={() => setConfirmClear(true)}>Clear all</button>)}
      </aside>
    </main>
  )
}
