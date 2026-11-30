import { Link } from 'react-router'
import type { Deal } from '../lib/api'
import { date, money } from '../lib/format'
import { LateLabel } from './LateLabel'
import { StagePill } from './StagePill'

export function DealRow({ d }: { d: Deal }) {
  return (
    <li className="lrow deal">
      <Link to={`/deals/${d.id}`} className="t1">
        {d.name}
      </Link>
      <StagePill stage={d.stage} />
      <span className="num">{money(d.value_cents)}</span>
      {d.close_date && (
        <span className="date-cell">
          <span className={d.is_late ? 'num late-date' : 'num muted'}>{date(d.close_date)}</span>
          {d.is_late && <LateLabel />}
        </span>
      )}
    </li>
  )
}
