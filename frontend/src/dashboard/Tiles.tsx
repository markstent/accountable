import type { ReactNode } from 'react'
import type { Dashboard } from '../lib/api'
import { count, money, percent } from '../lib/format'
import { monthName } from './months'

const W = 96
const H = 34
const PAD = 3

/** Sparkline points for a series; a flat or all-zero series runs along the bottom. */
export function sparkPoints(values: number[]): [number, number][] {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min
  const step = values.length > 1 ? (W - 2 * PAD) / (values.length - 1) : 0
  return values.map((v, i) => [
    PAD + i * step,
    H - PAD - (span > 0 ? ((v - min) / span) * (H - 2 * PAD) : 0),
  ])
}

function Spark({ values }: { values: number[] }) {
  const pts = sparkPoints(values)
  const last = pts[pts.length - 1]
  return (
    <svg className="spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <polyline
        points={pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
        fill="none"
        style={{ stroke: 'var(--primary)' }}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={last[0].toFixed(1)}
        cy={last[1].toFixed(1)}
        r="3"
        style={{ fill: 'var(--primary)' }}
      />
    </svg>
  )
}

function Tile({
  label,
  value,
  line,
  trend,
}: {
  label: string
  value: string
  line: ReactNode
  trend: number[]
}) {
  return (
    <div className="panel tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value num">{value}</div>
      <div className="tile-line">{line}</div>
      <Spark values={trend} />
    </div>
  )
}

function revenueLine(d: Dashboard): ReactNode {
  const last = d.revenue_last_month_cents
  const name = monthName(d.months[d.months.length - 2].month)
  if (last === 0) return `nothing won in ${name}`
  const change = Math.round(((d.revenue_this_month_cents - last) / last) * 100)
  return (
    <>
      <b className={change < 0 ? 'down' : undefined}>
        {change < 0 ? '-' : '+'}
        {Math.abs(change)}%
      </b>{' '}
      on {name}
    </>
  )
}

export function Tiles({ d }: { d: Dashboard }) {
  return (
    <section className="tiles" aria-label="Key figures">
      <Tile
        label="Revenue won this month"
        value={money(d.revenue_this_month_cents)}
        line={revenueLine(d)}
        trend={d.months.map((m) => m.revenue_cents)}
      />
      <Tile
        label="Open pipeline"
        value={money(d.open_pipeline_cents)}
        line={`across ${count(d.open_deal_count)} open ${d.open_deal_count === 1 ? 'deal' : 'deals'}`}
        trend={d.months.map((m) => m.pipeline_added_cents)}
      />
      <Tile
        label="Expected revenue"
        value={money(d.expected_revenue_cents)}
        line="weighted by probability"
        trend={d.months.map((m) => m.expected_added_cents)}
      />
      <Tile
        label="Win rate"
        value={d.win_rate === null ? '-' : percent(d.win_rate * 100)}
        line={d.win_rate === null ? 'no deals closed in 12 months' : 'last 12 months'}
        trend={d.months.map((m) => (m.won + m.lost > 0 ? m.won / (m.won + m.lost) : 0))}
      />
    </section>
  )
}
