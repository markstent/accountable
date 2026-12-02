import { TrendingUp } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { EmptyState } from '../components/EmptyState'
import type { Month } from '../lib/api'
import { money, moneyShort } from '../lib/format'
import { ChartTip, GRID, niceTicks, TICK } from './ChartTip'
import { monthFull, monthYear, useMonthTick } from './months'

export function RevenueChart({ months }: { months: Month[] }) {
  const month = useMonthTick(290)
  const total = months.reduce((sum, m) => sum + m.revenue_cents, 0)
  const ticks = niceTicks(Math.max(...months.map((m) => m.revenue_cents)))
  return (
    <section className="panel" aria-labelledby="revenue-title">
      <div className="ph">
        <h2 id="revenue-title">Revenue won per month</h2>
        <span className="sub">
          Last 12 months: <b className="num">{money(total)}</b>
        </span>
      </div>
      {total === 0 ? (
        <EmptyState icon={TrendingUp} title="No deals won in the last 12 months" />
      ) : (
        <div
          className="chart"
          role="img"
          aria-label={`Revenue won per month, ${monthFull(months[0].month)} to ${monthFull(months[months.length - 1].month)}`}
        >
          <ResponsiveContainer onResize={month.onResize} width="100%" aspect={1.8} maxHeight={270}>
            <AreaChart
              accessibilityLayer
              data={months}
              margin={{ top: 10, right: 12, bottom: 0, left: 0 }}
            >
              <defs>
                <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--primary)" stopOpacity={0.32} />
                  <stop offset="1" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis
                dataKey="month"
                tickFormatter={month.tick}
                tick={{ ...TICK, fontSize: 11 }}
                tickMargin={8}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              <YAxis
                ticks={ticks}
                domain={[0, ticks[ticks.length - 1]]}
                tickFormatter={moneyShort}
                tick={{ ...TICK, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                cursor={{ stroke: 'var(--cursor)', strokeDasharray: '3 3' }}
                isAnimationActive={false}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const row = payload[0].payload as Month
                  return (
                    <ChartTip title={monthYear(row.month)}>{money(row.revenue_cents)}</ChartTip>
                  )
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue_cents"
                stroke="var(--primary)"
                strokeWidth={2}
                fill="url(#rev-fill)"
                dot={{ r: 2.5, fill: 'var(--panel)', stroke: 'var(--primary)', strokeWidth: 1.5 }}
                activeDot={{ r: 5, fill: 'var(--primary)', stroke: 'var(--panel)', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
