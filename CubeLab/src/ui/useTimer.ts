import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Penalty } from '../engine/solves'
import { HOLD_MS, IDLE, interrupt, press, release, type Timer } from '../engine/timer'

const typing = (e: Event) => e.target instanceof Element && !!e.target.closest('input, textarea, select, dialog')

export interface TimerView {
  phase: 'idle' | 'inspecting' | 'holding' | 'ready' | 'running'
  ms: number
  /** Inspection time used so far, while inspecting. */
  inspected?: number
  pad: { onPointerDown: (e: PointerEvent) => void; onPointerUp: () => void; onPointerCancel: () => void }
}

/** Space (or a press on the pad): hold, release to start. Any key stops. Escape discards. */
export function useTimer(
  onStop: (ms: number, penalty: Penalty) => void,
  { enabled = true, inspection = false }: { enabled?: boolean; inspection?: boolean } = {},
): TimerView {
  const timer = useRef<Timer>(IDLE)
  const stopKey = useRef('')
  const latest = useRef({ onStop, inspection })
  latest.current = { onStop, inspection }
  const [phase, setPhase] = useState<TimerView['phase']>('idle')
  const [ms, setMs] = useState(0)
  const [inspected, setInspected] = useState<number>()
  const hold = useRef(0)

  const set = (t: Timer) => {
    timer.current = t
    window.clearTimeout(hold.current)
    if (t.phase === 'holding') hold.current = window.setTimeout(() => setPhase('ready'), HOLD_MS)
    const now = performance.now()
    const from = t.phase === 'inspecting' || t.phase === 'holding' ? t.from : undefined
    setInspected(from === undefined ? undefined : now - from)
    setPhase(t.phase === 'stopped' || t.phase === 'arming' ? 'idle' : t.phase)
  }
  const down = () => {
    const r = press(timer.current, performance.now(), latest.current.inspection)
    if (r.timer === timer.current) return
    set(r.timer)
    if (r.elapsed !== undefined) {
      setMs(r.elapsed)
      latest.current.onStop(r.elapsed, r.penalty ?? 'none')
    }
  }
  const up = () => set(release(timer.current, performance.now()))

  useEffect(() => {
    if (phase === 'idle') return
    const tick = () => {
      const t = timer.current
      const now = performance.now()
      if (t.phase === 'running') setMs(now - t.start)
      else if ((t.phase === 'inspecting' || t.phase === 'holding') && t.from !== undefined) setInspected(now - t.from)
    }
    tick()
    const id = window.setInterval(tick, 33)
    return () => window.clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (!enabled) return
    const eat = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopImmediatePropagation() // the key must not also press a button or rate the case
    }
    const onDown = (e: KeyboardEvent) => {
      const t = timer.current
      if (e.key === 'Escape' && t.phase !== 'idle' && t.phase !== 'stopped') {
        eat(e)
        set(IDLE)
        setMs(0)
        return
      }
      if (t.phase === 'running') {
        if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return
        eat(e)
        if (e.repeat) return
        stopKey.current = e.code
        return down()
      }
      if (e.code !== 'Space' || typing(e) || e.ctrlKey || e.altKey || e.metaKey) return
      eat(e)
      if (!e.repeat) down()
    }
    const onUp = (e: KeyboardEvent) => {
      const t = timer.current
      if (t.phase === 'stopped' && e.code === stopKey.current) {
        eat(e)
        up()
      } else if (e.code === 'Space' && !typing(e)) {
        eat(e)
        if (t.phase === 'holding' || t.phase === 'arming') up()
      }
    }
    const onBlur = () => set(interrupt(timer.current))
    window.addEventListener('keydown', onDown, true)
    window.addEventListener('keyup', onUp, true)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onDown, true)
      window.removeEventListener('keyup', onUp, true)
      window.removeEventListener('blur', onBlur)
      set(IDLE)
    }
    // The handlers only touch refs and state setters.
  }, [enabled])

  return {
    phase,
    ms,
    inspected,
    pad: {
      onPointerDown: (e) => {
        if (!enabled || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        down()
      },
      onPointerUp: () => enabled && up(),
      onPointerCancel: () => set(interrupt(timer.current)),
    },
  }
}
