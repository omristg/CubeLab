import type { Grouping } from '../data/cases'
import { BackupPanel } from './BackupPanel'
import { install, usePwa } from '../pwa'
import { actions, useApp, type Prefs } from '../store'

type Toggle = { [K in keyof Prefs]: Prefs[K] extends boolean ? K : never }[keyof Prefs]
const TOGGLES: [Toggle, string, string][] = [
  ['showPicture', 'Show picture', 'Show the case from the start. Off trains recognition on the cube.'],
  ['showName', 'Show name', 'Show the case name before the algorithm is revealed.'],
  ['inspection', 'Inspection', 'On the Timer screen, 15 seconds to look at the cube before each solve.'],
  ['practiceTimer', 'Practice timer', 'A small timer next to each build. Hold space to start.'],
  ['autoNext', 'Next after rating', 'Move to the next build as soon as you rate.'],
]

export function GroupingPicker() {
  const { grouping } = useApp().prefs
  const options: [Grouping, string][] = [['academy', 'Cube Academy'], ['classic', 'Classic']]
  return (
    <div className="pill" role="group" aria-label="Group cases by">
      {options.map(([id, label]) => (
        <button key={id} aria-pressed={grouping === id} onClick={() => actions.setPref({ grouping: id })}>{label}</button>
      ))}
    </div>
  )
}

export function Settings() {
  const { prefs } = useApp()
  const pwa = usePwa()
  return (
    <main className="settings">
      <h1>Settings</h1>
      <section className="setting">
        <div><h2>Case grouping</h2><p className="muted">How cases are divided everywhere in the app. Angles and algorithms stay the same.</p></div>
        <GroupingPicker />
      </section>
      {TOGGLES.map(([k, label, hint]) => (
        <label className="setting" key={k}>
          <div><h2>{label}</h2><p className="muted">{hint}</p></div>
          <input type="checkbox" role="switch" checked={prefs[k]} onChange={(e) => actions.setPref({ [k]: e.target.checked })} />
        </label>
      ))}
      {pwa.install && (
        <section className="setting">
          <div><h2>Install CubeLab</h2><p className="muted">Open it like any other app, also without internet.</p></div>
          <button className="primary" onClick={() => void install()}>Install</button>
        </section>
      )}
      <BackupPanel />
    </main>
  )
}
