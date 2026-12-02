import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Plus } from 'lucide-react'
import { useDroppable } from '@dnd-kit/core'
import {
  defaultRangeExtractor,
  measureElement,
  useWindowVirtualizer,
} from '@tanstack/react-virtual'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { DealForm } from '../components/DealForm'
import type { Column as ColumnData } from '../lib/api'
import { count, money } from '../lib/format'
import { stage as stageInfo } from '../lib/stages'
import { Card } from './Card'

// Each header's tint, and a stage name colour that reads on it (mockup B), from tokens.css.
const STAGE_TOKEN = {
  new: 's-new',
  qualified: 's-qual',
  proposal: 's-prop',
  negotiation: 's-neg',
  won: 's-won',
  lost: 's-lost',
}

const CARD_HEIGHT = 120 // a one-line card with its padding
const CARD_GAP = 7
const SIDE = 7

export function Column({
  column,
  openTotal,
  held = null,
}: {
  column: ColumnData
  openTotal: number
  /** The deal being dragged, which stays drawn wherever the page is scrolled. */
  held?: number | null
}) {
  const list = useRef<HTMLDivElement | null>(null)
  const { deals } = column
  const [focused, setFocused] = useState<number | null>(null)
  // The cards are placed from the top of the page; headers differ in height, so each list measures itself.
  const [scrollMargin, setScrollMargin] = useState(0)
  useLayoutEffect(() => {
    const measure = () => {
      const top = list.current!.getBoundingClientRect().top + window.scrollY
      setScrollMargin((was) => (Math.abs(was - top) > 0.5 ? top : was))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
    // The header can change height with the totals it shows.
  }, [column.count, column.total_cents, column.expected_cents])
  // A held or focused card must stay in the page, or the drag or the focus would be lost.
  const pinned = useMemo(
    () => [held, focused].map((id) => deals.findIndex((d) => d.id === id)).filter((i) => i >= 0),
    [deals, held, focused],
  )
  const virtualizer = useWindowVirtualizer({
    count: deals.length,
    getItemKey: (i) => deals[i].id,
    estimateSize: () => CARD_HEIGHT,
    gap: CARD_GAP,
    overscan: 6,
    // The library rounds each height, but cards are fractions of a pixel tall, so the gaps would shrink by up to half a pixel.
    measureElement: (el, entry, instance) =>
      entry?.borderBoxSize[0]?.blockSize ?? measureElement(el, entry, instance),
    scrollMargin,
    rangeExtractor: (range) =>
      [...new Set([...defaultRangeExtractor(range), ...pinned])].sort((a, b) => a - b),
  })
  const s = stageInfo(column.stage)
  const [adding, setAdding] = useState(false)
  const { setNodeRef, isOver } = useDroppable({ id: column.stage })
  const listRef = useCallback(
    (el: HTMLDivElement | null) => {
      setNodeRef(el)
      list.current = el
    },
    [setNodeRef],
  )
  const share = openTotal > 0 ? Math.round((column.total_cents / openTotal) * 100) : 0
  const empty = deals.length === 0
  return (
    <section className="col" aria-label={s.label} data-stage={column.stage}>
      <div className="chead" style={{ background: `var(--${STAGE_TOKEN[column.stage]}-head)` }}>
        <div className="c1">
          <span className="sw" style={{ background: s.color }} />
          <span className="cn" style={{ color: `var(--${STAGE_TOKEN[column.stage]}-ink)` }}>
            {s.label}
            {!s.open && (
              <>
                {' '}
                <span className="sub">90 days</span>
              </>
            )}
          </span>
          <span className="cc num" aria-label={`${column.count} deals`}>
            {count(column.count)}
          </span>
          <button
            type="button"
            className="cp"
            aria-label={`Add deal to ${s.label}`}
            onClick={() => setAdding(true)}
          >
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
            <Link className="all" to={`/deals?stage=${column.stage}&sort=close_date&dir=desc`}>
              View all in Deals
              <ArrowRight size={12} aria-hidden="true" />
            </Link>
          </>
        )}
      </div>
      <SortableContext items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={listRef}
          className={`cards${empty ? ' empty' : ''}${isOver ? ' over' : ''}`}
          style={empty ? undefined : { height: virtualizer.getTotalSize() }}
          onFocus={(e) => {
            const row = (e.target as Element).closest<HTMLElement>('[data-index]')
            setFocused(row ? deals[Number(row.dataset.index)].id : null)
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setFocused(null)
          }}
        >
          {empty
            ? 'No deals'
            : virtualizer.getVirtualItems().map((item) => (
                <div
                  key={item.key}
                  data-index={item.index}
                  ref={virtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    left: SIDE,
                    right: SIDE,
                    top: item.start - scrollMargin,
                  }}
                >
                  <Card deal={deals[item.index]} />
                </div>
              ))}
        </div>
      </SortableContext>
      <DealForm open={adding} onOpenChange={setAdding} defaults={{ stage: column.stage }} />
    </section>
  )
}
