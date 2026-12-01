import { useCallback, useEffect, useRef, useState } from 'react'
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
const HEAD_INK = {
  new: '#2B7690',
  qualified: '#236F8C',
  proposal: '#1A6684',
  negotiation: '#0F5C78',
  won: '#04785A',
  lost: '#4F6B75',
}

// Board.tsx draws a long column 200 cards at a time; past 100 drawn cards, content-visibility also skips painting off-screen ones.
// ponytail: windowing plus content-visibility, not a virtual list; switch to a virtualiser if a column of thousands drags slowly.
const LAZY_ABOVE = 100

export function Column({
  column,
  openTotal,
  more = false,
  step = Infinity,
  onNearEnd,
  onFarBelow,
}: {
  column: ColumnData
  openTotal: number
  more?: boolean
  /** How many cards the board draws at a time. */
  step?: number
  onNearEnd?: () => void
  /** Asks the board to draw only the first `keep` cards, once a whole window of them is far below the screen. */
  onFarBelow?: (keep: number) => void
}) {
  const sentinel = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement | null>(null)
  const near = useRef(onNearEnd)
  const far = useRef(onFarBelow)
  useEffect(() => {
    near.current = onNearEnd
    far.current = onFarBelow
  })
  const drawn = column.deals.length
  // Scrolling back up lets go of cards again, so a later drag doesn't pay for every card ever drawn.
  // It waits until a whole window is 3000px below the screen, twice the distance that draws more, so the two never fight.
  useEffect(() => {
    if (drawn <= step) return
    let frame = 0
    const check = () => {
      frame = 0
      const cards = list.current?.children
      const bottom = window.innerHeight
      if (!cards || cards[drawn - step].getBoundingClientRect().top < bottom + 3000) return
      // The first card more than 1500px below the screen; everything before it stays.
      let lo = 0
      let hi = drawn - step
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (cards[mid].getBoundingClientRect().top > bottom + 1500) hi = mid
        else lo = mid + 1
      }
      // A focused card stays drawn too, or focus would fall back to the page.
      const focused = Array.prototype.indexOf.call(cards, document.activeElement)
      far.current?.(Math.max(lo + 1, focused + 1))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check)
    }
    // Capture hears every scroll on the page, so this still works if the column ever scrolls in a box of its own.
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true })
      cancelAnimationFrame(frame)
    }
  }, [drawn, step])
  // A fresh observer per drawn count fires again at once if the sentinel is still in range.
  useEffect(() => {
    const el = sentinel.current
    if (!more || !el) return
    const io = new IntersectionObserver(
      (e) => e.some((x) => x.isIntersecting) && near.current?.(),
      { rootMargin: '0px 0px 1500px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [more, drawn])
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
  const empty = column.deals.length === 0
  return (
    <section className="col" aria-label={s.label} data-stage={column.stage}>
      <div className="chead" style={{ background: `color-mix(in srgb, ${s.color} 28%, #E5ECEE)` }}>
        <div className="c1">
          <span className="sw" style={{ background: s.color }} />
          <span className="cn" style={{ color: HEAD_INK[column.stage] }}>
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
      <SortableContext items={column.deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={listRef}
          className={`cards${empty ? ' empty' : ''}${isOver ? ' over' : ''}${column.deals.length > LAZY_ABOVE ? ' lazy' : ''}`}
        >
          {empty ? 'No deals' : column.deals.map((d) => <Card key={d.id} deal={d} />)}
        </div>
      </SortableContext>
      {more && <div key={drawn} ref={sentinel} className="more" aria-hidden="true" />}
      <DealForm open={adding} onOpenChange={setAdding} defaults={{ stage: column.stage }} />
    </section>
  )
}
