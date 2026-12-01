import { Activity as ActivityIcon } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { RecordLink } from '../components/RecordLink'
import { ICONS, text } from '../components/Timeline'
import type { Activity } from '../lib/api'
import { recentWhen } from '../lib/format'

export function RecentActivity({ items }: { items: Activity[] }) {
  return (
    <section className="panel" aria-labelledby="recent-title">
      <div className="ph">
        <h2 id="recent-title">Recent activity</h2>
        <span className="sub">Latest 10</span>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={ActivityIcon} title="Nothing logged yet" />
      ) : (
        <ul className="dl">
          {items.map((a) => {
            const { icon: Icon, label } = ICONS[a.type]
            return (
              <li key={a.id} className="dl-row dl-ra">
                <span
                  className={a.type === 'stage_change' ? 'dl-icon info' : 'dl-icon'}
                  title={label}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span className="sr-only">{label}</span>
                </span>
                <div className="dl-main">
                  <div className="dl-t1">{text(a)}</div>
                  <div className="dl-t2">
                    {a.deal_id !== null ? (
                      <RecordLink kind="deals" id={a.deal_id} name={a.deal_name} />
                    ) : (
                      <RecordLink kind="contacts" id={a.contact_id} name={a.contact_name} />
                    )}
                  </div>
                </div>
                <div className="dl-date num muted">{recentWhen(a.occurred_at)}</div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
