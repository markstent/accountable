import { forwardRef, memo, useMemo, type HTMLAttributes } from 'react'
import { Link } from 'react-router'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { LateLabel } from '../components/LateLabel'
import { StagePill } from '../components/StagePill'
import type { Deal } from '../lib/api'
import { date, money } from '../lib/format'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

type Props = { deal: Deal; overlay?: boolean } & HTMLAttributes<HTMLAnchorElement>

// Its own memoised component: a drag re-renders every card's link and drag props, but the text only changes with the deal.
const CardBody = memo(function CardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <div className="ct">
        <StagePill stage={deal.stage} />
        {deal.is_late && <LateLabel />}
      </div>
      <div className="dn">{deal.name}</div>
      <div className={deal.organization_name ? 'org' : 'org none'}>
        {deal.organization_name ?? 'No organization'}
      </div>
      <div className="cm">
        <span className="v num">{money(deal.value_cents)}</span>
        {deal.close_date && (
          <span className={`d num${deal.is_late ? ' lt' : ''}`}>{date(deal.close_date)}</span>
        )}
      </div>
      {deal.contact_name ? (
        <div className="pc">
          <span className="av">{initials(deal.contact_name)}</span>
          {deal.contact_name}
        </div>
      ) : (
        <div className="pc org none">
          <span className="av" />
          No contact
        </div>
      )}
    </>
  )
})

/** The card itself: a real link to the deal, so middle click and "open in new tab" work. */
// Memoised too: during a drag every card re-renders for dnd-kit, but only the ones that move need a new link.
export const CardView = memo(
  forwardRef<HTMLAnchorElement, Props>(function CardView(
    { deal, overlay, className = '', ...rest },
    ref,
  ) {
    return (
      <Link
        ref={ref}
        to={`/deals/${deal.id}`}
        draggable={false}
        className={`card ${overlay ? 'overlay' : ''} ${className}`}
        {...rest}
      >
        <CardBody deal={deal} />
      </Link>
    )
  }),
)

export const Card = memo(function Card({ deal }: { deal: Deal }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  })
  // dnd-kit marks the node role="button"; this one stays a link, and Space (not Enter) lifts it.
  // The same object while the card stays put, so CardView can skip rendering.
  const moved = CSS.Translate.toString(transform)
  const style = useMemo(() => ({ transform: moved, transition }), [moved, transition])
  return (
    <CardView
      ref={setNodeRef}
      deal={deal}
      style={style}
      className={isDragging ? 'dragging' : ''}
      {...attributes}
      role={undefined}
      {...listeners}
    />
  )
})
