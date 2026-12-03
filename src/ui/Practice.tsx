import { useEffect, useMemo, useState } from 'react'
import type { Grade } from '../engine/mastery'
import { diagramState } from '../engine/identify'
import { caseAverage, current, masteryOf, type Session } from '../engine/session'
import { alignment, finalTurn, stateAfter } from '../engine/solution'
import { actions, algOf, caseById, useApp } from '../store'
import { CaseDiagram } from './CaseDiagram'
import { setInfo } from '../data/catalog'
import { href } from './route'
import { formatTime } from '../engine/solves'
import { PracticeTimer } from './PracticeTimer'
import { CaseDialog } from './CaseDialog'

const GRADES: [Grade, string][] = [['missed', 'Missed'], ['hesitated', 'Hesitated'], ['knew', 'Knew it']]
const PREFS: ['showPicture' | 'showName' | 'autoNext' | 'practiceTimer', string][] = [['showPicture', 'Show picture'], ['showName', 'Show name'], ['autoNext', 'Next after rating'], ['practiceTimer', 'Timer']]

/** With `solo`, builds of that one case only, apart from the selection. */
export function Practice({ solo }: { solo?: string }) {
  const app = useApp()
  const main = app.sessions[app.set]
  const own = app.solo?.id === solo ? app.solo?.session : undefined
  const session = !solo ? main : own ? { ...own, mastery: main.mastery } : undefined
  // Entered and left by the same component, which stays in place meanwhile.
  useEffect(() => {
    if (!solo) return
    actions.enterSolo(solo)
    return actions.leaveSolo
  }, [solo])
  return session ? <Builds solo={solo} session={session} /> : null
}

function Builds({ solo, session }: { solo?: string; session: Session }) {
  const app = useApp()
  const main = app.sessions[app.set]
  const item = current(session)
  const [revealedFor, setRevealedFor] = useState('')
  const [open, setOpen] = useState<string>()
  const itemKey = `${app.set}:${session.items.length}:${session.cursor}:${item?.setup}`
  const revealed = revealedFor === itemKey
  const ready = session.selected.length > 0

  useEffect(() => {
    if (ready && !solo) actions.ensureItem()
  }, [app.set, ready, solo])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (!ready || e.repeat || e.ctrlKey || e.metaKey || e.altKey || open) return
      if (t.matches('textarea, select, input:not([type=checkbox])')) return
      if (e.key === 'ArrowRight') actions.next()
      else if (e.key === 'ArrowLeft') actions.previous()
      else if (e.code === 'KeyA') setRevealedFor((k) => (k === itemKey ? '' : itemKey))
      else if (['1', '2', '3'].includes(e.key)) actions.grade(GRADES[Number(e.key) - 1][0])
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [itemKey, open, ready])

  const alg = item ? algOf(app, item.caseId) : ''
  const view = useMemo(() => {
    if (!item) return undefined
    const set = caseById(item.caseId).set
    const state = stateAfter(item.setup)
    const pre = alignment(set, state, alg) ?? ''
    return { picture: diagramState(caseById(item.caseId)), pre, post: finalTurn(set, state, pre, alg) }
  }, [item, alg])

  if (!ready) {
    return (
      <main className="empty">
        <h1>Choose what to practice</h1>
        <p className="muted">Pick the {app.set} cases you are working on. CubeLab will rotate between them.</p>
        <a className="btn primary" href={href('algorithms', app.set)}>Choose {app.set} cases</a>
      </main>
    )
  }
  if (!item || !view) return null

  const c = caseById(item.caseId)
  const weakest = [...session.selected].sort((a, b) => masteryOf(session, a).value - masteryOf(session, b).value)
  const practised = session.items.filter((i) => i.grade)

  return (
    <main className="practice">
      <section className="stage">
        <div className="setup">
          {solo && <p className="row between solo-bar"><a className="link" href={href('algorithms', app.set, solo)}>← Algorithms</a><strong>{c.name} only</strong></p>}
          <p className="muted">
            {setInfo(app.set).start} Yellow up, blue front.
          </p>
          <p className="moves" aria-label="Setup moves">
            {item.setup.split(' ').map((m, i) => <span key={i}>{m}</span>)}
          </p>
        </div>

        <div className="shape">
          {app.prefs.showPicture || revealed
            ? <CaseDiagram state={view.picture} set={c.set} label="The case as pictured in the guide" />
            : <div className="hidden-shape">Picture hidden</div>}
          <button className="link name" onClick={() => setOpen(c.id)}>{solo || app.prefs.showName || revealed ? `${c.name} · ${c.groups[app.prefs.grouping]}` : 'Case details'}</button>
        </div>

        <div className="solution">
          {revealed ? (
            <>
            <p className="alg">
              {view.pre && <span className="auf" title="Turn first to line up the case">{view.pre}</span>}
              <span>{alg}</span>
              {view.post && <span className="auf" title="Final turn">{view.post}</span>}
            </p>
            {view.pre && <p className="muted">Built from another side: do {view.pre} first, or turn the whole cube.</p>}
            </>
          ) : (
            <button onClick={() => setRevealedFor(itemKey)}>Show algorithm <kbd>A</kbd></button>
          )}
        </div>

        {app.prefs.practiceTimer && <PracticeTimer key={itemKey} saved={item.ms} enabled={!open} />}

        <div className="grades">
          {GRADES.map(([g, label], i) => (
            <button key={g} className={`grade ${g}`} aria-pressed={item.grade === g} onClick={() => actions.grade(g)}>
              {label} <kbd>{i + 1}</kbd>
            </button>
          ))}
        </div>
        <div className="row between nav">
          <button disabled={session.cursor === 0} onClick={actions.previous}>← Previous</button>
          <span className="muted">{session.cursor + 1} / {session.items.length}</span>
          <button onClick={actions.next}>Next →</button>
        </div>
      </section>

      <aside>
        <header className="row between">
          <h2>{solo ? 'One case' : `Practicing ${session.selected.length}`}</h2>
          <a className="link" href={href('algorithms', app.set, solo)}>{solo ? 'All cases' : 'Change'}</a>
        </header>
        <ul className="list">
          {weakest.map((id) => {
            const m = masteryOf(session, id)
            return (
              <li key={id}>
                <button onClick={() => setOpen(id)}>
                  <span>{caseById(id).name}</span>
                  <span className="bar"><i style={{ width: `${m.value}%` }} /></span>
                  <span className="num">{Math.round(m.value)}%</span>
                  <span className="num muted" title="Times practiced">×{practised.filter((i) => i.caseId === id).length}</span>
                  {app.prefs.practiceTimer && <span className="num" title="Average time">{formatTime(caseAverage(session, id))}</span>}
                </button>
              </li>
            )
          })}
        </ul>
        {solo && (
          <label className="check">
            <input type="checkbox" checked={main.selected.includes(solo)} onChange={(e) => { actions.select(e.target.checked ? [...main.selected, solo] : main.selected.filter((id) => id !== solo)); e.target.blur() }} /> In my practice selection
          </label>
        )}
        <div className="prefs">
          {PREFS.map(([k, label]) => (
            <label className="check" key={k}>
              <input type="checkbox" checked={app.prefs[k]} onChange={(e) => { actions.setPref({ [k]: e.target.checked }); e.target.blur() }} /> {label}
            </label>
          ))}
        </div>
      </aside>
      {open && <CaseDialog key={open} id={open} onClose={() => setOpen(undefined)} />}
    </main>
  )
}
