import { useState } from 'react'
import { exportBackup, readBackup, restoreBackup, type Backup } from '../backup'
import { useApp } from '../store'

export function BackupPanel() {
  const app = useApp()
  const pdfs = app.library.filter((i) => i.kind === 'pdf').length
  const [withFiles, setWithFiles] = useState(true)
  const [pending, setPending] = useState<Backup>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const attempt = async (fn: () => Promise<void>) => {
    setBusy(true)
    setMessage('')
    try {
      await fn()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }
  const save = () =>
    attempt(async () => {
      const url = URL.createObjectURL(await exportBackup(withFiles))
      const a = document.createElement('a')
      a.href = url
      a.download = `cubelab-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      setMessage('Backup created. Check your downloads.')
    })

  return (
    <section className="form">
      <div>
        <h2>Backup</h2>
        <p className="muted">A copy of everything on this device. Use it to move to another device or to stay safe.</p>
      </div>
      {pdfs > 0 && <label className="check"><input type="checkbox" checked={withFiles} onChange={(e) => setWithFiles(e.target.checked)} /> Include PDF files ({pdfs})</label>}
      <div className="row">
        <button className="primary" disabled={busy} onClick={save}>Download backup</button>
        <label className="btn">
          Restore from file
          <input className="visually-hidden" type="file" accept="application/json,.json" onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void attempt(async () => setPending(readBackup(await f.text())))
          }} />
        </label>
      </div>
      {pending && (
        <div className="field" role="alert">
          <p>
            Backup{pending.date && ` from ${pending.date.slice(0, 10)}`}: {pending.state.solving.solves.length} solves, {pending.state.library.length} library items,
            {' '}{Object.keys(pending.state.sessions.OLL.mastery).length + Object.keys(pending.state.sessions.PLL.mastery).length} rated cases.
            {pending.missingFiles > 0 && ` ${pending.missingFiles} PDF files are not included.`}
          </p>
          <p><strong>This replaces all CubeLab data on this device, and in your account if you are signed in.</strong></p>
          <div className="row">
            <button disabled={busy} onClick={() => attempt(async () => { await restoreBackup(pending); setPending(undefined); setMessage('Backup restored.') })}>Replace my data</button>
            <button onClick={() => setPending(undefined)}>Cancel</button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  )
}
