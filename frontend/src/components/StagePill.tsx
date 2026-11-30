import type { Stage } from '../lib/api'
import { stage } from '../lib/stages'

export function StagePill({ stage: key }: { stage: Stage }) {
  const s = stage(key)
  return (
    <span className="chip" style={{ background: s.color, color: s.ink }}>
      {s.label}
    </span>
  )
}
