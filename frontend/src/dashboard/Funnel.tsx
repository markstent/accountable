import { Filter } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import type { FunnelStep } from '../lib/api'
import { count, money, moneyShort } from '../lib/format'
import { stage } from '../lib/stages'

export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const first = steps[0]
  // A bar is its stage's value over the first stage's; if that is all zero, fall back to counts.
  const share = (s: FunnelStep) =>
    first.value_cents > 0 ? s.value_cents / first.value_cents : s.count / first.count
  return (
    <section className="panel" aria-labelledby="funnel-title">
      <div className="ph">
        <h2 id="funnel-title">Pipeline funnel</h2>
        <span className="sub">Value reached each stage</span>
      </div>
      {first.count === 0 ? (
        <EmptyState icon={Filter} title="No deals created in the last 12 months" />
      ) : (
        <>
          <div className="fn">
            {steps.map((s) => {
              const info = stage(s.stage)
              const deals = `${count(s.count)} ${s.count === 1 ? 'deal' : 'deals'}`
              return (
                <div className="fn-row" key={s.stage}>
                  <div className="fn-label">
                    <b>{info.label}</b> &middot; <span className="num">{deals}</span>
                  </div>
                  <div
                    className="fn-bar num"
                    style={{
                      width: `${Math.min(share(s), 1) * 100}%`,
                      background: info.color,
                      color: info.ink,
                    }}
                    title={`${info.label}: ${money(s.value_cents)}, ${deals}`}
                  >
                    {moneyShort(s.value_cents)}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="sub fn-foot">Deals created in the last 12 months</div>
        </>
      )}
    </section>
  )
}
