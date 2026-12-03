import type { ReactNode } from 'react'

const SECTIONS: [string, string, ReactNode][] = [
  ['start', 'Quick start', (
    <ol>
      <li>Open <a href="#/algorithms/3x3/OLL">Algorithms</a> and tap the cases you want to work on. Four to eight is a good start.</li>
      <li>Press <strong>Practice</strong> at the bottom.</li>
      <li>Hold the cube with <strong>yellow up and blue front</strong> and do the moves on screen.</li>
      <li>Recognize the case and solve it.</li>
      <li>Rate yourself: Missed, Hesitated or Knew it. The next case appears.</li>
    </ol>
  )],
  ['practice', 'Practice', (
    <ul>
      <li><strong>OLL:</strong> after solving a case, go straight to the next build. You do not need to solve PLL in between.</li>
      <li><strong>PLL:</strong> start from a solved cube. A correct solution leaves it solved for the next build.</li>
      <li>The case appears from a random side, so you practice recognition. The picture always shows the guide's side.</li>
      <li><strong>Show algorithm</strong> reveals the picture, name and algorithm. A small move before it, such as <em>U2</em>, lines the case up. You can turn the whole cube instead.</li>
      <li><strong>Previous</strong> brings back exactly the same build. <strong>Next</strong> without rating is a skip and does not count.</li>
      <li>The small timer is optional. It saves a time for the case and never rates for you.</li>
    </ul>
  )],
  ['engine', 'How the next case is chosen', (
    <ul>
      <li>With two or more cases, the same one never comes twice in a row. With four or more, at least two others come in between.</li>
      <li>Cases you know less appear more often. Cases you know well still come back.</li>
      <li>A missed case returns after two to four others, or sooner in a very small set.</li>
      <li>Ratings move the percentage: Missed lowers it, Knew it raises it, Hesitated pulls it toward 50%.</li>
    </ul>
  )],
  ['algorithms', 'Algorithms', (
    <ul>
      <li>Tap a case to select it, or use <strong>Select group</strong>, All, None, or Below 50%.</li>
      <li>Press ▶ on a case to <strong>practice only that one</strong>, whatever is selected. Ratings count as usual; its builds and times are not added to the history of your selection.</li>
      <li>A yellow line under a picture at the top shows how much of that group is selected.</li>
      <li>Tap its percentage to set how well you know it, lock that number, or save <strong>your own algorithm</strong>. CubeLab checks that it solves the case.</li>
      <li>Name a selection and press Save to reuse it later.</li>
      <li><strong>Group by</strong> switches between the Cube Academy and classic groups.</li>
    </ul>
  )],
  ['timer', 'Timer', (
    <ul>
      <li>Scramble with <strong>white up and green front</strong>. The small net shows the result.</li>
      <li>Hold space until the time turns green, then release. Press any key to stop. On a phone, press and hold the time area and tap it to stop.</li>
      <li><strong>15 s inspection:</strong> press space once to start the countdown, then hold and release to solve. Starting after 15 seconds adds 2 seconds; after 17 it is a DNF.</li>
      <li>ao5 and ao12 drop the best and worst solve. Use +2, DNF or Delete last to correct the last solve.</li>
    </ul>
  )],
  ['library', 'Library', (
    <ul>
      <li>Save links, YouTube videos and PDF files, with a topic and notes.</li>
      <li>Link a tutorial to cases and it appears when you open those cases.</li>
      <li>Videos need an internet connection. PDFs are stored on this device.</li>
    </ul>
  )],
  ['install', 'Install the app', (
    <ul>
      <li><strong>Computer or Android:</strong> use Install on Home or in <a href="#/settings">Settings</a> when it appears, or the browser menu.</li>
      <li><strong>iPhone or iPad:</strong> in Safari, tap Share, then Add to Home Screen. Install it before you start practicing: its data may be separate from Safari, so move it with a backup.</li>
      <li>After the first visit CubeLab works offline, except for videos and links. A message appears when a new version is ready.</li>
    </ul>
  )],
  ['account', 'Account', (
    <ul>
      <li>Optional. In <a href="#/settings">Settings</a>, sign in with Google to keep ratings, selections, algorithms, solves, settings and library links the same on all your devices.</li>
      <li>It works offline too. Changes are sent when you are online again. If two devices change the same thing, the later change wins.</li>
      <li>PDF files and the history of builds stay on each device. Use a backup to move PDF files.</li>
      <li>On a shared computer, use Sign out and remove data. See <a href="#/privacy">Privacy</a>.</li>
    </ul>
  )],
  ['data', 'Your data', (
    <ul>
      <li>Without an account, everything stays in this browser on this device. Clearing site data deletes it.</li>
      <li>In <a href="#/settings">Settings</a>, download a backup and restore it on another device. Restoring replaces what is there, and in your account when you are signed in.</li>
    </ul>
  )],
]

const KEYS: [string, string][] = [
  ['1 / 2 / 3', 'Missed / Hesitated / Knew it'],
  ['← / →', 'Previous / next build'],
  ['A', 'Show or hide the algorithm'],
  ['Space', 'Timer: hold, then release'],
  ['Any key', 'Stop a running timer'],
  ['Esc', 'Cancel the timer or inspection without saving'],
]

export function Guide() {
  return (
    <main className="guide">
      <h1>Guide</h1>
      <nav className="toc" aria-label="Guide sections">
        {SECTIONS.map(([id, title]) => (
          <button key={id} onClick={() => document.getElementById(`guide-${id}`)?.scrollIntoView({ behavior: 'smooth' })}>{title}</button>
        ))}
        <button onClick={() => document.getElementById('guide-keys')?.scrollIntoView({ behavior: 'smooth' })}>Keyboard</button>
      </nav>
      {SECTIONS.map(([id, title, body]) => <section key={id} id={`guide-${id}`}><h2>{title}</h2>{body}</section>)}
      <section id="guide-keys">
        <h2>Keyboard</h2>
        <table className="keys"><tbody>{KEYS.map(([k, what]) => <tr key={k}><th scope="row">{k}</th><td>{what}</td></tr>)}</tbody></table>
      </section>
    </main>
  )
}
