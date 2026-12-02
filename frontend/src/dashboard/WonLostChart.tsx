import { BarChart3 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState } from '../components/EmptyState'
import type { Month } from '../lib/api'
import { ChartTip, GRID, niceTicks, TICK } from './ChartTip'
import { monthFull, monthYear, useMonthTick } from './months'

export function WonLostChart({ months }: { months: Month[] }) {
  const month = useMonthTick(320)
  const empty = months.every((m) => m.won + m.lost === 0)
  const ticks = niceTicks(Math.max(...months.flatMap((m) => [m.won, m.lost])), true)
  return (
    <section className="panel" aria-labelledby="wonlost-title">
      <div className="ph">
        <h2 id="wonlost-title">Deals won and lost</h2>
        <div className="legend">
          <span>
            <i style={{ background: 'var(--primary)' }} />
            Won
          </span>
          <span>
            <i style={{ background: 'var(--coral)' }} />
            Lost
          </span>
        </div>
      </div>
      {empty ? (
        <EmptyState icon={BarChart3} title="No deals closed in the last 12 months" />
      ) : (
        <div
          className="chart"
          role="img"
          aria-label={`Deals won and lost per month, ${monthFull(months[0].month)} to ${monthFull(months[months.length - 1].month)}`}
        >
          <ResponsiveContainer onResize={month.onResize} width="100%" aspect={1.8} maxHeight={230}>
            <BarChart
              accessibilityLayer
              data={months}
              barGap={1}
              margin={{ top: 10, right: 4, bottom: 0, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis
                dataKey="month"
                tickFormatter={month.tick}
                tick={TICK}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              <YAxis
                ticks={ticks}
                domain={[0, ticks[ticks.length - 1]]}
                allowDecimals={false}
                tick={TICK}
                axisLine={false}
                tickLine={false}
                width={26}
              />
              <Tooltip
                cursor={{ fill: 'var(--tint)', stroke: 'var(--bar-cursor-edge)' }}
                isAnimationActive={false}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const row = payload[0].payload as Month
                  return (
                    <ChartTip title={monthYear(row.month)}>
                      Won {row.won} &middot; Lost {row.lost}
                    </ChartTip>
                  )
                }}
              />
              <Bar
                dataKey="won"
                fill="var(--primary)"
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="lost"
                fill="var(--coral)"
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
