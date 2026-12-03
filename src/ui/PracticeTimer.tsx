import { formatTime } from '../engine/solves'
import { actions } from '../store'
import { useTimer } from './useTimer'

/** Small timer for one build. Mounted per item, so moving on resets it. */
export function PracticeTimer({ saved, enabled }: { saved?: number; enabled: boolean }) {
  const t = useTimer((ms) => actions.setItemTime(ms), { enabled })
  const text = t.phase === 'running' ? formatTime(t.ms, 1) : t.phase === 'idle' ? formatTime(saved ?? 0) : '0.00'
  return (
    <div className={`pad small ${t.phase}`} {...t.pad} title="Hold space and release to start. Any key stops.">
      <span className="time" role="timer">{text}</span>
      <kbd>Space</kbd>
    </div>
  )
}
