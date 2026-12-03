import { useRef, useState, type FormEvent } from 'react'
import { CASES } from '../data/cases'
import { isReady, SETS } from '../data/catalog'
import { diagramState } from '../engine/identify'
import { webUrl, youtubeEmbed, type LibraryItem } from '../engine/library'
import { deleteFile, isPdf, putFiles } from '../files'
import { actions, caseById, useApp } from '../store'
import { CaseDiagram } from './CaseDiagram'
import { Viewer } from './Viewer'

const KIND = { link: 'Link', youtube: 'YouTube', pdf: 'PDF' }
const TOPICS = ['General', ...SETS.map((s) => s.id)]
const MAX_FILE = 100 * 1024 * 1024

/** Opens links in a new tab, videos and PDFs inside the app. */
export function ItemButton({ item, label }: { item: LibraryItem; label?: string }) {
  const [open, setOpen] = useState(false)
  const text = label ?? `${KIND[item.kind]}: ${item.title}`
  if (item.kind === 'link') return <a className="btn" href={item.url} target="_blank" rel="noopener noreferrer">{text}</a>
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>{text}</button>
      {open && <Viewer item={item} onClose={() => setOpen(false)} />}
    </>
  )
}

function ItemForm({ item, onDone }: { item?: LibraryItem; onDone: () => void }) {
  const [source, setSource] = useState<'web' | 'pdf'>(item?.kind === 'pdf' ? 'pdf' : 'web')
  const [url, setUrl] = useState(item?.url ?? '')
  const [title, setTitle] = useState(item?.title ?? '')
  const [topic, setTopic] = useState(item?.topic ?? 'General')
  const [caseIds, setCaseIds] = useState(item?.caseIds ?? [])
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const cases = isReady(topic) ? CASES.filter((c) => c.set === topic) : []

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const base = { id: item?.id ?? crypto.randomUUID(), topic, caseIds, notes: notes.trim(), at: item?.at ?? Date.now() }
    if (source === 'web') {
      const address = webUrl(url)
      if (!address) return setError('Enter a valid web address.')
      actions.saveItem({ ...base, kind: youtubeEmbed(address) ? 'youtube' : 'link', url: address, title: title.trim() || new URL(address).hostname.replace(/^www\./, '') })
      if (item?.kind === 'pdf') void deleteFile(item.id).catch(() => undefined)
      return onDone()
    }
    const f = file.current?.files?.[0]
    if (!f && item?.kind !== 'pdf') return setError('Choose a PDF file.')
    if (f) {
      setBusy(true)
      try {
        if (f.size > MAX_FILE) return setError('The file is larger than 100 MB.')
        if (!(await isPdf(f))) return setError('This file is not a PDF.')
        await putFiles(new Map([[base.id, new Blob([f], { type: 'application/pdf' })]]))
      } catch {
        return setError('The file could not be saved. The device may be out of space.')
      } finally {
        setBusy(false)
      }
    }
    actions.saveItem({ ...base, kind: 'pdf', url: '', title: title.trim() || f?.name.replace(/\.pdf$/i, '') || 'PDF' })
    onDone()
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="pill" role="group" aria-label="Type">
        <button type="button" aria-pressed={source === 'web'} onClick={() => setSource('web')}>Link or YouTube</button>
        <button type="button" aria-pressed={source === 'pdf'} onClick={() => setSource('pdf')}>PDF file</button>
      </div>
      {source === 'web'
        ? <label key="web" className="field">Address<input placeholder="https://" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
        : <label key="pdf" className="field">{item?.kind === 'pdf' ? 'Replace file (optional)' : 'File'}<input ref={file} type="file" accept="application/pdf,.pdf" /></label>}
      <div className="two">
        <label className="field">Title<input dir="auto" value={title} placeholder="Optional" maxLength={120} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="field">Topic
          <select value={topic} onChange={(e) => { setTopic(e.target.value); setCaseIds([]) }}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
      </div>
      {cases.length > 0 && (
        <details open={caseIds.length > 0}>
          <summary>Link to cases ({caseIds.length})</summary>
          <div className="picker">
            {cases.map((c) => (
              <button type="button" key={c.id} aria-pressed={caseIds.includes(c.id)} onClick={() => setCaseIds((ids) => (ids.includes(c.id) ? ids.filter((x) => x !== c.id) : [...ids, c.id]))}>
                <CaseDiagram state={diagramState(c)} set={c.set} label="" />{c.name}
              </button>
            ))}
          </div>
        </details>
      )}
      <label className="field">Notes<textarea dir="auto" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  )
}

export function Library() {
  const { library } = useApp()
  const [editing, setEditing] = useState<string>()
  const [removing, setRemoving] = useState<string>()
  const [topic, setTopic] = useState('All')
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const items = library.filter((i) => (topic === 'All' || i.topic === topic) && (!q || `${i.title} ${i.notes} ${i.url}`.toLowerCase().includes(q)))

  const remove = (i: LibraryItem) => {
    actions.deleteItem(i.id)
    if (i.kind === 'pdf') void deleteFile(i.id).catch(() => undefined)
    setRemoving(undefined)
  }

  return (
    <main className="library">
      <div className="row between">
        <h1>Library</h1>
        {editing !== 'new' && <button className="primary" onClick={() => setEditing('new')}>Add tutorial</button>}
      </div>
      {editing === 'new' && <ItemForm onDone={() => setEditing(undefined)} />}
      {library.length > 0 && (
        <div className="row between">
          <div className="pill" role="group" aria-label="Topic">
            {['All', ...TOPICS].map((t) => <button key={t} aria-pressed={topic === t} onClick={() => setTopic(t)}>{t}</button>)}
          </div>
          <input aria-label="Search" placeholder="Search" dir="auto" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      )}
      {!items.length && editing !== 'new' && <p className="muted">{library.length ? 'Nothing matches.' : 'Save links, YouTube videos and PDF files you learn from.'}</p>}
      {items.map((i) => editing === i.id ? <ItemForm key={i.id} item={i} onDone={() => setEditing(undefined)} /> : (
        <article className="item" key={i.id}>
          <div>
            <h2 dir="auto">{i.title}</h2>
            <p className="row"><span className="badge">{KIND[i.kind]}</span><span className="badge">{i.topic}</span>{i.caseIds.filter(caseById).map((id) => <span className="badge" key={id}>{caseById(id).name}</span>)}</p>
            {i.notes && <p className="muted" dir="auto">{i.notes}</p>}
          </div>
          {removing === i.id ? (
            <div className="row"><button onClick={() => remove(i)}>Delete</button><button onClick={() => setRemoving(undefined)}>Cancel</button></div>
          ) : (
            <div className="row"><ItemButton item={i} label="Open" /><button onClick={() => setEditing(i.id)}>Edit</button><button aria-label={`Delete ${i.title}`} onClick={() => setRemoving(i.id)}>✕</button></div>
          )}
        </article>
      ))}
    </main>
  )
}
