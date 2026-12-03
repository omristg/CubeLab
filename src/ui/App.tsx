import { useEffect } from 'react'
import { SETS } from '../data/catalog'
import { applyUpdate, usePwa } from '../pwa'
import { actions, useApp } from '../store'
import { Cases } from './Cases'
import { Guide } from './Guide'
import { Home } from './Home'
import { Library } from './Library'
import { Practice } from './Practice'
import { Privacy } from './Privacy'
import { href, useRoute } from './route'
import { Solve } from './Solve'
import { Settings } from './Settings'

export function App() {
  const route = useRoute()
  const app = useApp()
  const { update } = usePwa()
  const set = 'set' in route ? route.set : undefined
  const here = set ?? app.set
  const caseId = 'caseId' in route ? route.caseId : undefined

  useEffect(() => {
    if (set && set !== app.set) actions.setSet(set)
  }, [set, app.set])
  useEffect(() => {
    // The algorithms screen brings the case itself into view.
    if (!(route.page === 'algorithms' && caseId)) window.scrollTo(0, 0)
  }, [route.page, set, caseId])

  const link = (page: string, to: string, label: string) => (
    <a href={to} aria-current={route.page === page ? 'page' : undefined}>{label}</a>
  )
  return (
    <>
      <header className="top">
        <a className="brand" href="#/"><img src="./icons/favicon.svg" alt="" width="28" height="28" />CubeLab</a>
        <nav className="pill" aria-label="Main">
          {link('home', '#/', 'Home')}
          {link('practice', href('practice', here), 'Practice')}
          {link('algorithms', href('algorithms', here), 'Algorithms')}
          {link('timer', '#/timer', 'Timer')}
          {link('library', '#/library', 'Library')}
        </nav>
        <div className="top-end">
        {set && (
          <nav className="pill sets" aria-label="Algorithm set">
            {SETS.filter((s) => s.ready).map((s) => (
              <a key={s.id} href={href(route.page as 'practice' | 'algorithms', s.id)} aria-current={s.id === set ? 'true' : undefined}>{s.name}</a>
            ))}
          </nav>
        )}
        <a className="btn icon" href="#/guide" aria-label="Guide" title="Guide" aria-current={route.page === 'guide' ? 'page' : undefined}>?</a>
        <a className="btn icon" href="#/settings" aria-label="Settings" title="Settings" aria-current={route.page === 'settings' ? 'page' : undefined}>⚙</a>
        </div>
      </header>
      {route.page === 'home' && <Home />}
      {route.page === 'library' && <Library />}
      {route.page === 'guide' && <Guide />}
      {route.page === 'privacy' && <Privacy />}
      {route.page === 'timer' && <Solve />}
      {route.page === 'settings' && <Settings />}
      {update && (
        <div className="update" role="status">
          A new version is ready.
          <button className="primary" onClick={() => void applyUpdate()}>Reload</button>
        </div>
      )}
      {set && set === app.set && (route.page === 'practice' ? <Practice key={caseId ?? ''} solo={caseId} /> : <Cases focus={caseId} />)}
    </>
  )
}
