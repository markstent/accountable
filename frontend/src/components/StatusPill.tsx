import type { Status } from '../lib/api'

export const STATUS_LABELS: Record<Status, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  customer: 'Customer',
}

const COLORS: Record<Status, { bg: string; ink: string }> = {
  lead: { bg: 'var(--marigold-wash)', ink: 'var(--marigold-ink)' },
  qualified: { bg: 'var(--info-wash)', ink: 'var(--info-ink)' },
  customer: { bg: 'var(--primary-wash)', ink: 'var(--primary-ink)' },
}

export function StatusPill({ status }: { status: Status }) {
  const c = COLORS[status]
  return (
    <span className="chip" style={{ background: c.bg, color: c.ink }}>
      {STATUS_LABELS[status]}
    </span>
  )
}
