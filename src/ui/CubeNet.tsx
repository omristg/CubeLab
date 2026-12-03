import type { State } from '../engine/cube'

// Scramble orientation: white up, green front. U R F D L B
const COLORS = ['#fff', '#ee0000', '#00d800', '#ffff00', '#ffa100', '#0000f2']
const AT = [[3, 0], [6, 3], [3, 3], [3, 6], [0, 3], [9, 3]]

export function CubeNet({ state }: { state: State }) {
  return (
    <svg className="net" viewBox="-0.2 -0.2 12.4 9.4" role="img" aria-label="Scrambled cube">
      {state.map((v, i) => {
        const [x, y] = AT[Math.floor(i / 9)]
        return <rect key={i} x={x + (i % 3)} y={y + Math.floor((i % 9) / 3)} width={1} height={1} fill={COLORS[Math.floor(v / 9)]} stroke="#000" strokeWidth={0.12} />
      })}
    </svg>
  )
}
