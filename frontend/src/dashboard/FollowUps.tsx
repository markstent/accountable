import { CalendarCheck } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { EmptyState } from '../components/EmptyState'
import { RecordLink } from '../components/RecordLink'
import { ICONS } from '../components/Timeline'
import type { Activity } from '../lib/api'
import { followUpDate } from '../lib/format'
import { useUpdateActivity } from '../lib/queries'

export function FollowUps({ overdue, upcoming }: { overdue: Activity[]; upcoming: Activity[] }) {
  const update = useUpdateActivity()
  // Rows that have been ticked and are fading out, until the refreshed list drops them.
  const [fading, setFading] = useState<number[]>([])
  const stopFading = (id: number) => setFading((f) => f.filter((x) => x !== id))

  const undo = (a: Activity) => {
    stopFading(a.id)
    update.mutate(
      { id: a.id, body: { done: false } },
      { onError: (err) => toast.error(err.message) },
    )
  }
  const markDone = (a: Activity) => {
    setFading((f) => [...f, a.id])
    update.mutate(
      { id: a.id, body: { done: true } },
      {
        onSuccess: () =>
          toast('Follow-up marked done', {
            action: { label: 'Undo', onClick: () => undo(a) },
            duration: 5000,
          }),
        onError: (err) => {
          stopFading(a.id)
          toast.error(err.message)
        },
      },
    )
  }

  const rows = [...overdue, ...upcoming]
  return (
    <section className="panel" aria-labelledby="followups-title">
      <div className="ph">
        <h2 id="followups-title">Follow-ups</h2>
        <span className="sub">
          <b className="num down">{overdue.length}</b> overdue &middot;{' '}
          <span className="num">{upcoming.length}</span> upcoming
        </span>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No follow-ups due" />
      ) : (
        <ul className="dl dl-scroll">
          {rows.map((a) => {
            const { icon: Icon } = ICONS[a.type]
            const late = a.is_overdue
            return (
              <li
                key={a.id}
                className={fading.includes(a.id) ? 'dl-row dl-fu dl-fade' : 'dl-row dl-fu'}
              >
                <input
                  type="checkbox"
                  className="cb"
                  checked={fading.includes(a.id)}
                  disabled={fading.includes(a.id)}
                  aria-label={`Mark "${a.description}" done`}
                  onChange={() => markDone(a)}
                />
                <span className="dl-icon">
                  <Icon size={14} aria-hidden="true" />
                </span>
                <div className="dl-main">
                  <div className="dl-t1">{a.description}</div>
                  <div className="dl-t2">
                    {late && <span className="dl-tag">Overdue</span>}
                    {a.deal_id !== null ? (
                      <RecordLink kind="deals" id={a.deal_id} name={a.deal_name} />
                    ) : (
                      <RecordLink kind="contacts" id={a.contact_id} name={a.contact_name} />
                    )}
                  </div>
                </div>
                <div className={late ? 'dl-date num down' : 'dl-date num'}>
                  {followUpDate(a.follow_up_date!)}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
