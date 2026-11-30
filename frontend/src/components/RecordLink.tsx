import { Link } from 'react-router'
import type { Kind } from '../lib/api'

/** A link to a record's page, or muted italic "none" text (like "No organization") when it's missing. */
export function RecordLink({
  kind,
  id,
  name,
  none,
}: {
  kind: Kind
  id: number | null
  name: string | null
  none?: string
}) {
  if (id === null) return none ? <span className="none">{none}</span> : null
  return (
    <Link to={`/${kind}/${id}`} className="lk">
      {name}
    </Link>
  )
}
