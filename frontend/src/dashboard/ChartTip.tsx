import type { ReactNode } from 'react'

/** The Midnight tooltip box shared by both charts. */
export function ChartTip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="chart-tip">
      <div className="chart-tip-title">{title}</div>
      <div className="chart-tip-body">{children}</div>
    </div>
  )
}

/** Axis tick text: JetBrains Mono 10px, muted. */
export const TICK = {
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 10,
  fill: 'rgba(7,59,76,.65)',
}
export const GRID = 'rgba(7,59,76,.08)'

/** Round axis steps (1, 2, 2.5 or 5 times a power of ten), five to seven of them, from 0 to the first above the max, so the tallest point never touches the top. */
export function niceTicks(max: number, whole = false): number[] {
  if (max <= 0) return [0, 1]
  const raw = max / 6
  const pow = 10 ** Math.floor(Math.log10(raw))
  let step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!
  if (whole) step = Math.max(1, Math.ceil(step))
  const ticks = [0]
  while (ticks[ticks.length - 1] <= max) ticks.push(ticks.length * step)
  return ticks
}
