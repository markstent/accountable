import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { count } from '../lib/format'

/** A panel on a record page listing linked records, with a small Add button. */
export function LinkedPanel({
  title,
  total,
  addLabel,
  onAdd,
  empty,
  children,
}: {
  title: string
  total: number | undefined
  addLabel: string
  onAdd: () => void
  empty: string
  children: ReactNode
}) {
  return (
    <section className="panel" aria-label={title}>
      <div className="panel-head">
        <h2>
          {title} {total !== undefined && <span className="muted num">{count(total)}</span>}
        </h2>
        <button type="button" className="btn sec sm" onClick={onAdd}>
          <Plus size={14} aria-hidden="true" />
          {addLabel}
        </button>
      </div>
      {total === 0 ? <p className="muted">{empty}</p> : <ul className="lrows">{children}</ul>}
    </section>
  )
}
