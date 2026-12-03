import { useEffect, useRef, useState } from 'react'
import { diagramState } from '../engine/identify'
import { masteryOf } from '../engine/session'
import { algError } from '../engine/solution'
import { href } from './route'
import { actions, algOf, caseById, useApp } from '../store'
import { ItemButton } from './Library'
import { CaseDiagram } from './CaseDiagram'

export function CaseDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const app = useApp()
  const c = caseById(id)
  const m = masteryOf(app.sessions[c.set], id)
  const ref = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(algOf(app, id))
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])
  const related = app.library.filter((i) => i.caseIds.includes(id))
  const error = algError(c, draft)
  const changed = draft.trim() !== algOf(app, id)

  return (
    <dialog ref={ref} className="dialog" aria-label={c.name} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="dialog-body">
        <header className="row between">
          <div>
            <h2>{c.name}</h2>
            <p className="muted">{c.groups[app.prefs.grouping]}</p>
          </div>
          <button className="icon" aria-label="Close" onClick={() => ref.current?.close()}>✕</button>
        </header>
        <div className="dialog-diagram">
          <CaseDiagram state={diagramState(c)} set={c.set} label={c.name} />
        </div>
        <label className="field">
          <span className="row between"><span>How well I know it</span><strong>{Math.round(m.value)}%</strong></span>
          <input type="range" min={0} max={100} step={5} value={Math.round(m.value)} onChange={(e) => actions.setMastery(id, { value: Number(e.target.value) })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={m.locked} onChange={(e) => actions.setMastery(id, { locked: e.target.checked })} />
          Lock: ratings will not change it
        </label>
        <label className="field">
          <span>My algorithm</span>
          <textarea rows={2} spellCheck={false} autoCapitalize="off" value={draft} onChange={(e) => setDraft(e.target.value)} />
        </label>
        {related.length > 0 && <div className="field"><span>Tutorials</span>{related.map((i) => <ItemButton key={i.id} item={i} />)}</div>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <a className="btn" href={href('practice', c.set, id)} onClick={onClose}>Practice only this</a>
          <button className="primary" disabled={!!error || !changed} onClick={() => actions.setAlg(id, draft.trim() === c.alg ? undefined : draft.trim())}>
            Save algorithm
          </button>
          {app.algs[id] && <button onClick={() => { actions.setAlg(id, undefined); setDraft(c.alg) }}>Restore default</button>}
        </div>
      </div>
    </dialog>
  )
}
