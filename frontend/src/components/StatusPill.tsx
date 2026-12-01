import type { Status } from '../lib/api'

export const STATUS_LABELS: Record<Status, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  customer: 'Customer',
}

const COLORS: Record<Status, { bg: string; ink: string }> = {
  lead: { bg: 'rgba(255,193,69,.22)', ink: 'var(--marigold-ink)' },
  qualified: { bg: 'rgba(17,138,178,.13)', ink: 'var(--info-ink)' },
  customer: { bg: 'rgba(6,214,160,.16)', ink: 'var(--primary-ink)' },
}

export function StatusPill({ status }: { status: Status }) {
  const c = COLORS[status]
  return (
    <span className="chip" style={{ background: c.bg, color: c.ink }}>
      {STATUS_LABELS[status]}
    </span>
  )
}
