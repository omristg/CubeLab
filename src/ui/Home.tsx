import { CASES } from '../data/cases'
import { isReady, PUZZLES } from '../data/catalog'
import { diagramState } from '../engine/identify'
import { masteryOf } from '../engine/session'
import { averageOf, formatTime, result } from '../engine/solves'
import { useApp } from '../store'
import { CaseDiagram } from './CaseDiagram'
import { InstallPrompt } from './Install'
import { href } from './route'

export function Home() {
  const app = useApp()
  const { solves } = app.solving
  return (
    <main className="home">
      <p className="note">New here? <a href="#/guide">Read the short guide</a>.</p>
      <InstallPrompt />
      {PUZZLES.map((p) => (
        <section key={p.id}>
          <h1>{p.name}</h1>
          <div className="cards">
            {p.sets.map((s) => {
              if (!isReady(s.id)) {
                return (
                  <article key={s.id} className="card soon">
                    <h2>{s.name}</h2>
                    <p className="muted">{s.title}</p>
                    <p className="muted">Coming later</p>
                  </article>
                )
              }
              const session = app.sessions[s.id]
              const cases = CASES.filter((c) => c.set === s.id)
              const pct = Math.round(cases.reduce((t, c) => t + masteryOf(session, c.id).value, 0) / cases.length)
              const n = session.selected.length
              return (
                <article key={s.id} className="card">
                  <div className="card-art"><CaseDiagram state={diagramState(cases[0])} set={s.id} label="" /></div>
                  <h2>{s.name}</h2>
                  <p className="muted">{s.title}</p>
                  <p className="row"><span className="bar"><i style={{ width: `${pct}%` }} /></span><span>{pct}% known</span></p>
                  <p className="muted">{n ? `${n} of ${cases.length} cases selected` : `${cases.length} cases`}</p>
                  <div className="row">
                    <a className="btn primary" href={href(n ? 'practice' : 'algorithms', s.id)}>{n ? 'Practice' : 'Choose cases'}</a>
                    {n > 0 && <a className="btn" href={href('algorithms', s.id)}>Algorithms</a>}
                  </div>
                </article>
              )
            })}
            <article className="card">
              <h2>Library</h2>
              <p className="muted">Your tutorials in one place</p>
              <p className="muted">{app.library.length ? `${app.library.length} saved` : 'Nothing saved yet'}</p>
              <div className="row"><a className="btn" href="#/library">Open</a></div>
            </article>
            <article className="card">
              <h2>Full solve</h2>
              <p className="muted">Scramble and timer</p>
              <p className="muted">{solves.length ? `${solves.length} solves, best ${formatTime(Math.min(...solves.map(result)))}, ao5 ${formatTime(averageOf(solves, 5))}` : 'No solves yet'}</p>
              <div className="row"><a className="btn primary" href="#/timer">Start</a></div>
            </article>
          </div>
        </section>
      ))}
    </main>
  )
}
