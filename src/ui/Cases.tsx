import { useState } from 'react'
import { CASES, groupsOf } from '../data/cases'
import { diagramState } from '../engine/identify'
import { masteryOf } from '../engine/session'
import { actions, algOf, useApp } from '../store'
import { CaseDiagram } from './CaseDiagram'
import { setInfo } from '../data/catalog'
import { href } from './route'
import { GroupingPicker } from './Settings'
import { CaseDialog } from './CaseDialog'

const STATES = new Map(CASES.map((c) => [c.id, diagramState(c)]))

export function Cases() {
  const app = useApp()
  const session = app.sessions[app.set]
  const [open, setOpen] = useState<string>()
  const [name, setName] = useState('')
  const cases = CASES.filter((c) => c.set === app.set)
  const groups = groupsOf(app.set, app.prefs.grouping)
  const selected = new Set(session.selected)
  const presets = app.presets.filter((p) => p.set === app.set)

  const apply = (ids: string[], on: boolean) => {
    const s = new Set(selected)
    for (const id of ids) {
      if (on) s.add(id)
      else s.delete(id)
    }
    actions.select([...s])
  }

  return (
    <main className="cases">
      <section className="intro">
        <div><h1>{app.set} ({cases.length})</h1><p className="muted">{setInfo(app.set).title}</p></div>
        <div className="row"><span className="muted">Group by</span><GroupingPicker /></div>
      </section>
      <nav className="jump" aria-label="Jump to group">
        {groups.map((g, i) => (
          <button key={g.name} title={g.name} onClick={() => document.getElementById(`group-${i}`)?.scrollIntoView({ behavior: 'smooth' })}>
            <CaseDiagram state={STATES.get(g.cases[0].id)!} set={app.set} label={`Jump to ${g.name}`} />
          </button>
        ))}
      </nav>
      <section className="toolbar">
        <div className="row">
          <span className="muted">Select</span>
          <button onClick={() => apply(cases.map((c) => c.id), true)}>All</button>
          <button onClick={() => actions.select([])}>None</button>
          <button onClick={() => actions.select(cases.filter((c) => masteryOf(session, c.id).value < 50).map((c) => c.id))}>Below 50%</button>
        </div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); actions.savePreset(name.trim()); setName('') }}>
          <input aria-label="Name for this selection" placeholder="Name this selection" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <button disabled={!name.trim() || !selected.size}>Save</button>
        </form>
      </section>
      {presets.length > 0 && (
        <section className="row presets" aria-label="Saved selections">
          {presets.map((p) => (
            <span className="chip" key={p.id}>
              <button onClick={() => actions.select(p.ids)}>{p.name} <span className="muted">{p.ids.length}</span></button>
              <button aria-label={`Delete ${p.name}`} onClick={() => actions.deletePreset(p.id)}>✕</button>
            </span>
          ))}
        </section>
      )}
      {groups.map((g, i) => {
        const list = g.cases
        const on = list.filter((c) => selected.has(c.id)).length
        return (
          <section key={g.name} id={`group-${i}`} className="group">
            <header className="row">
              <h2>{g.name}</h2>
              <span className="muted">{on} / {list.length}</span>
              <button className="link" onClick={() => apply(list.map((c) => c.id), on < list.length)}>
                {on < list.length ? 'Select group' : 'Clear group'}
              </button>
            </header>
            <div className="grid">
              {list.map((c) => {
                const m = masteryOf(session, c.id)
                const pct = Math.round(m.value)
                return (
                  <article key={c.id} className={selected.has(c.id) ? 'tile on' : 'tile'}>
                    <button className="tile-main" aria-pressed={selected.has(c.id)} aria-label={c.name} onClick={() => apply([c.id], !selected.has(c.id))}>
                      <CaseDiagram state={STATES.get(c.id)!} set={c.set} label={c.name} />
                      <span className="tile-name">{c.name}</span>
                      <span className="tile-alg">{algOf(app, c.id)}</span>
                    </button>
                    <button className="tile-pct" aria-label={`${c.name}: ${pct}% known. Edit`} onClick={() => setOpen(c.id)}>
                      <span className="bar"><i style={{ width: `${pct}%` }} /></span>
                      <span>{pct}%{m.locked ? ' 🔒' : ''}</span>
                    </button>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}
      <footer className="sticky">
        <span><strong>{selected.size}</strong> selected</span>
        {selected.size > 0 && <a className="btn primary" href={href('practice', app.set)}>Practice</a>}
      </footer>
      {open && <CaseDialog key={open} id={open} onClose={() => setOpen(undefined)} />}
    </main>
  )
}
