import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Plus } from 'lucide-react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { DealForm } from '../components/DealForm'
import type { Column as ColumnData } from '../lib/api'
import { count, money } from '../lib/format'
import { stage as stageInfo } from '../lib/stages'
import { Card } from './Card'

// Stage name colours dark enough to read on the tinted header (mockup B).
const HEAD_INK = { new: '#2B7690', qualified: '#236F8C', proposal: '#1A6684', negotiation: '#0F5C78', won: '#04785A', lost: '#4F6B75' }

// ponytail: content-visibility instead of a virtual list; switch to a virtualiser if columns of thousands feel slow (Phase 8 perf test)
const LAZY_ABOVE = 100

export function Column({ column, openTotal }: { column: ColumnData; openTotal: number }) {
  const s = stageInfo(column.stage)
  const [adding, setAdding] = useState(false)
  const { setNodeRef, isOver } = useDroppable({ id: column.stage })
  const share = openTotal > 0 ? Math.round((column.total_cents / openTotal) * 100) : 0
  const empty = column.deals.length === 0
  return (
    <section className="col" aria-label={s.label} data-stage={column.stage}>
      <div className="chead" style={{ background: `color-mix(in srgb, ${s.color} 28%, #E5ECEE)` }}>
        <div className="c1">
          <span className="sw" style={{ background: s.color }} />
          <span className="cn" style={{ color: HEAD_INK[column.stage] }}>
            {s.label}
            {!s.open && <> <span className="sub">90 days</span></>}
          </span>
          <span className="cc num" aria-label={`${column.count} deals`}>{count(column.count)}</span>
          <button type="button" className="cp" aria-label={`Add deal to ${s.label}`} onClick={() => setAdding(true)}>
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="cv num">{money(column.total_cents)}</div>
        {s.open ? (
          <>
            <div className="ce num">Expected {money(column.expected_cents)}</div>
            <div className="vb">
              <div className="vt">
                <i style={{ width: `${share}%`, background: s.color }} />
              </div>
              <span className="num">{share}%</span>
            </div>
          </>
        ) : (
          <>
            <div className="ce">Closed in the last 90 days</div>
            <Link className="all" to={`/deals?sort=close_date&dir=desc`}>
              View all in Deals
              <ArrowRight size={12} aria-hidden="true" />
            </Link>
          </>
        )}
      </div>
      <SortableContext items={column.deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={`cards${empty ? ' empty' : ''}${isOver ? ' over' : ''}${column.deals.length > LAZY_ABOVE ? ' lazy' : ''}`}
        >
          {empty ? 'No deals' : column.deals.map((d) => <Card key={d.id} deal={d} />)}
        </div>
      </SortableContext>
      <DealForm open={adding} onOpenChange={setAdding} defaults={{ stage: column.stage }} />
    </section>
  )
}
