import { LL, STICKERS, type State } from '../engine/cube'
import type { SetId } from '../data/cases'

const COLORS = ['var(--st-u)', 'var(--st-r)', 'var(--st-f)', 'var(--st-d)', 'var(--st-l)', 'var(--st-b)']
const MID = 180
const PITCH = 74
/** Side strips lean away in perspective: distance from the middle and half-length, near and far edge. */
const NEAR = { out: 111, half: 110 }
const FAR = { out: 143, half: 100 }
const GAP = 2.5

type Point = [number, number]

function corners(i: number): Point[] {
  const { pos, normal } = STICKERS[i]
  if (normal[1]) {
    const x = MID + (pos[0] - 0.5) * PITCH
    const y = MID + (pos[2] - 0.5) * PITCH
    return [[x, y], [x + PITCH, y], [x + PITCH, y + PITCH], [x, y + PITCH]]
  }
  const along = normal[0] ? pos[2] : pos[0]
  const edge = ({ out, half }: typeof NEAR): [Point, Point] => {
    const cell = (half * 2) / 3
    const from = (along - 0.5) * cell + (along > -1 ? GAP : 0)
    const to = (along + 0.5) * cell - (along < 1 ? GAP : 0)
    const place = (a: number): Point => (normal[0] ? [MID + normal[0] * out, MID + a] : [MID + a, MID + normal[2] * out])
    return [place(from), place(to)]
  }
  const [a, b] = edge(NEAR)
  const [c, d] = edge(FAR)
  return [a, b, d, c]
}

// The face first, so the strips sit on top of its thick black frame.
const CELLS = LL.map((i) => ({ i, face: i < 9, points: corners(i).map((p) => p.join()).join(' ') })).sort((a, b) => Number(b.face) - Number(a.face))

/** Top view of the last layer, in the style of common algorithm sheets. */
export function CaseDiagram({ state, set, label }: { state: State; set: SetId; label: string }) {
  return (
    <svg className="diagram" viewBox="32 32 296 296" role="img" aria-label={label} aria-hidden={label ? undefined : true}>
      {CELLS.map(({ i, face, points }) => {
        const f = Math.floor(state[i] / 9)
        return (
          <polygon
            key={i}
            points={points}
            fill={set === 'OLL' && f !== 0 ? 'var(--st-off)' : COLORS[f]}
            stroke="#000"
            strokeWidth={face ? 12 : 4}
            strokeLinejoin="round"
          />
        )
      })}
    </svg>
  )
}
