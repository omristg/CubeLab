import { useEffect, useState } from 'react'
import { accountsAvailable, chooseJoin, deleteAccount, openAccounts, signIn, signOut, syncNow, useSync } from '../sync'

const TIME = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' })

export function AccountPanel() {
  const s = useSync()
  const [asking, setAsking] = useState<'out' | 'delete'>()
  const [busy, setBusy] = useState(false)
  useEffect(() => void openAccounts(), [])
  if (!accountsAvailable()) return null

  const attempt = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } finally {
      setBusy(false)
      setAsking(undefined)
    }
  }
  const status =
    s.phase === 'syncing' ? 'Syncing…'
    : s.phase === 'synced' ? `Synced${s.lastSync ? ` at ${TIME.format(s.lastSync)}` : ''}`
    : s.phase === 'waiting' ? 'Waiting for a connection'
    : s.phase === 'error' ? 'Not synced' : ''

  return (
    <section className="form">
      <div>
        <h2>Account</h2>
        <p className="muted">
          {s.email ? <>Signed in as <strong>{s.email}</strong>. {status}</> : 'Optional. Sign in with Google to keep your progress and algorithms the same on all your devices.'}
        </p>
      </div>

      {s.phase === 'choose' && (
        <div className="field" role="alert">
          <p><strong>{s.otherAccount ? 'This device has data from a different account.' : 'This device and your account both have data.'}</strong></p>
          <p className="muted">A backup of this device is downloaded first.</p>
          <div className="choices">
            <button className={s.otherAccount ? '' : 'primary'} disabled={busy} onClick={() => attempt(() => chooseJoin('merge'))}>
              <strong>Combine both</strong><span>Where both have the same item, the account's is kept.</span>
            </button>
            <button className={s.otherAccount ? 'primary' : ''} disabled={busy} onClick={() => attempt(() => chooseJoin('account'))}>
              <strong>Use the account</strong><span>Replaces what is on this device, except PDF files.</span>
            </button>
            <button disabled={busy} onClick={() => attempt(() => chooseJoin('device'))}>
              <strong>Use this device</strong><span>Replaces what is in the account.</span>
            </button>
          </div>
          <div className="row"><button disabled={busy} onClick={() => attempt(() => signOut(false))}>Cancel and sign out</button></div>
        </div>
      )}

      {!s.email && (
        <div className="row">
          {s.phase === 'out' && <button className="primary" disabled={busy} onClick={() => attempt(signIn)}>Sign in with Google</button>}
          {s.phase === 'loading' && <span className="muted">Loading…</span>}
          {s.phase === 'waiting' && <button onClick={() => void openAccounts()}>Try again</button>}
        </div>
      )}

      {s.email && s.phase !== 'choose' && !asking && (
        <div className="row">
          <button disabled={busy || s.phase === 'syncing'} onClick={() => attempt(syncNow)}>Sync now</button>
          <button disabled={busy} onClick={() => setAsking('out')}>Sign out</button>
          <button disabled={busy} onClick={() => setAsking('delete')}>Delete account</button>
        </div>
      )}
      {asking === 'out' && (
        <div className="field" role="alert">
          <p>On a shared computer, remove your data from it. It stays in your account, except PDF files and the history of builds.</p>
          <div className="row">
            <button className="primary" disabled={busy} onClick={() => attempt(() => signOut(false))}>Sign out, keep data here</button>
            <button disabled={busy} onClick={() => attempt(() => signOut(true))}>Sign out and remove data</button>
            <button disabled={busy} onClick={() => setAsking(undefined)}>Cancel</button>
          </div>
        </div>
      )}
      {asking === 'delete' && (
        <div className="field" role="alert">
          <p><strong>This deletes your CubeLab account and everything stored in it. It cannot be undone.</strong> Data on this device stays. Sign out on your other devices first.</p>
          <div className="row">
            <button disabled={busy} onClick={() => attempt(deleteAccount)}>Delete my account</button>
            <button disabled={busy} onClick={() => setAsking(undefined)}>Cancel</button>
          </div>
        </div>
      )}
      {s.message && <p role="status">{s.message}</p>}
      <p className="muted"><a href="#/privacy">Privacy</a></p>
    </section>
  )
}
