import {
  ArrowRight,
  Check,
  FileText,
  Mail,
  Pencil,
  Phone,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { AlertDialog } from 'radix-ui'
import { Fragment, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import type { Activity, ActivityKind, Kind } from '../lib/api'
import { dateTime, dayHeading, followUpDate } from '../lib/format'
import { useDeleteActivity, useTimeline, useUpdateActivity } from '../lib/queries'
import { stage } from '../lib/stages'
import { LogActivityForm } from './LogActivityForm'
import { useReturnFocus } from './RecordDialog'

export const ICONS: Record<ActivityKind, { icon: LucideIcon; label: string }> = {
  note: { icon: FileText, label: 'Note' },
  call: { icon: Phone, label: 'Call' },
  email: { icon: Mail, label: 'Email' },
  stage_change: { icon: ArrowRight, label: 'Stage change' },
}

export const text = (a: Activity) =>
  a.type === 'stage_change' && a.from_stage && a.to_stage
    ? `Moved from ${stage(a.from_stage).label} to ${stage(a.to_stage).label}`
    : (a.description ?? '')

/** Where an entry came from, when that isn't the page's own record. */
function origin(a: Activity, kind: Kind): { to: string; name: string } | null {
  if (kind === 'deals') return null
  if (a.deal_id !== null) return { to: `/deals/${a.deal_id}`, name: a.deal_name ?? 'deal' }
  if (kind === 'organizations' && a.contact_id !== null)
    return { to: `/contacts/${a.contact_id}`, name: a.contact_name ?? 'contact' }
  return null
}

/** The timeline panel. Contacts and deals can edit it; an organization's is read-only history. */
export function Timeline({ kind, id }: { kind: Kind; id: number }) {
  const timeline = useTimeline(kind, id)
  const [editing, setEditing] = useState<number | null>(null)
  const [doomed, setDoomed] = useState<Activity | null>(null)
  const items = timeline.data?.pages.flatMap((p) => p.items) ?? []
  const parentKind = kind === 'organizations' ? null : kind

  return (
    <section className="panel" aria-labelledby="timeline-title">
      <div className="panel-head">
        <h2 id="timeline-title">Timeline</h2>
      </div>
      {timeline.isLoading ? (
        <span className="skel" />
      ) : timeline.isError ? (
        <p className="muted">{timeline.error.message}</p>
      ) : items.length === 0 ? (
        <p className="muted">Nothing logged yet</p>
      ) : (
        <ul className="tl">
          {items.map((a, i) => {
            const day = a.occurred_at.slice(0, 10)
            return (
              <Fragment key={a.id}>
                {(i === 0 || items[i - 1].occurred_at.slice(0, 10) !== day) && (
                  <li className="tl-day">{dayHeading(day)}</li>
                )}
                <li className="tl-item">
                  {editing === a.id && parentKind ? (
                    <div className="tl-edit">
                      <LogActivityForm
                        parentKind={parentKind}
                        parentId={id}
                        activity={a}
                        onDone={() => setEditing(null)}
                      />
                    </div>
                  ) : (
                    <Entry
                      a={a}
                      from={origin(a, kind)}
                      canEdit={parentKind !== null}
                      onEdit={() => setEditing(a.id)}
                      onDelete={() => setDoomed(a)}
                    />
                  )}
                </li>
              </Fragment>
            )
          })}
        </ul>
      )}
      {timeline.hasNextPage && (
        <button
          type="button"
          className="btn sec tl-more"
          disabled={timeline.isFetchingNextPage}
          onClick={() => void timeline.fetchNextPage()}
        >
          {timeline.isFetchingNextPage ? 'Loading...' : 'Show more'}
        </button>
      )}
      {doomed && <ConfirmActivityDelete activity={doomed} onClose={() => setDoomed(null)} />}
    </section>
  )
}

function Entry({
  a,
  from,
  canEdit,
  onEdit,
  onDelete,
}: {
  a: Activity
  from: { to: string; name: string } | null
  canEdit: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const update = useUpdateActivity()
  const { icon: Icon, label } = ICONS[a.type]
  const toggle = (done: boolean) =>
    update.mutate({ id: a.id, body: { done } }, { onError: (err) => toast.error(err.message) })
  const overdue = a.follow_up_date && a.is_overdue

  return (
    <>
      <span className="tl-badge" data-type={a.type} title={label}>
        <Icon size={14} aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </span>
      <div className="tl-body">
        <p className="tl-text">{text(a)}</p>
        <div className="tl-meta">
          <span className="num">{dateTime(a.occurred_at)}</span>
          {from && (
            <span>
              on{' '}
              <Link to={from.to} className="lk">
                {from.name}
              </Link>
            </span>
          )}
          {a.follow_up_date && (
            <span className={a.done ? 'tl-fu done' : overdue ? 'tl-fu od' : 'tl-fu'}>
              {a.done && <Check size={12} aria-hidden="true" />}
              Follow up {followUpDate(a.follow_up_date)}
              {overdue && <span className="tag">Overdue</span>}
            </span>
          )}
          {a.follow_up_date && (
            <label className="tl-done">
              <input
                type="checkbox"
                className="cb"
                checked={a.done}
                disabled={update.isPending}
                onChange={(e) => toggle(e.target.checked)}
              />
              Done
            </label>
          )}
        </div>
      </div>
      {a.type !== 'stage_change' && canEdit && (
        <span className="row-actions tl-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={`Edit ${label.toLowerCase()}`}
            onClick={onEdit}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Delete ${label.toLowerCase()}`}
            onClick={onDelete}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </span>
      )}
    </>
  )
}

function ConfirmActivityDelete({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const del = useDeleteActivity()
  const returnFocus = useReturnFocus()
  const confirm = () =>
    del.mutate(activity.id, {
      onSuccess: () => {
        toast.success('Activity deleted')
        onClose()
      },
      onError: (err) => toast.error(err.message),
    })
  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content className="dlg" onCloseAutoFocus={returnFocus}>
          <div className="dlg-head">
            <AlertDialog.Title className="dlg-title">Delete this activity?</AlertDialog.Title>
          </div>
          <div className="dlg-body">
            <AlertDialog.Description className="dlg-text">{text(activity)}</AlertDialog.Description>
          </div>
          <div className="dlg-foot">
            <AlertDialog.Cancel className="btn sec">Cancel</AlertDialog.Cancel>
            <button type="button" className="btn danger" disabled={del.isPending} onClick={confirm}>
              {del.isPending ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
