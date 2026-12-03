import { dismissInstall, install, isApple, isInstalled, usePwa } from '../pwa'

const AppleSteps = () => (
  <p className="muted">
    Tap Share <svg className="share" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M8 10H5v11h14V10h-3" /></svg>, then <strong>Add to Home Screen</strong>. If it is not there, open this page in Safari.
  </p>
)

/** Shown on Home until installed or closed. */
export function InstallPrompt() {
  const pwa = usePwa()
  const apple = isApple()
  if (pwa.dismissed || isInstalled() || !(pwa.install || apple)) return null
  return (
    <section className="install" aria-label="Install CubeLab">
      <img src="./icons/favicon.svg" alt="" width="40" height="40" />
      <div className="grow">
        <h2>Install CubeLab</h2>
        {apple ? <AppleSteps /> : <p className="muted">Open it like any other app, also without internet.</p>}
      </div>
      {pwa.install && <button className="primary" onClick={() => void install()}>Install</button>}
      <button className="icon" aria-label="Close install message" onClick={dismissInstall}>✕</button>
    </section>
  )
}

export function InstallSetting() {
  const pwa = usePwa()
  const apple = isApple()
  if (isInstalled() || !(pwa.install || apple)) return null
  return (
    <section className="setting">
      <div>
        <h2>Install CubeLab</h2>
        {apple ? <AppleSteps /> : <p className="muted">Open it like any other app, also without internet.</p>}
      </div>
      {pwa.install && <button className="primary" onClick={() => void install()}>Install</button>}
    </section>
  )
}
