import type { ReactNode } from 'react'

/** Label and value pairs. `wide` facts (such as notes) take the full row. */
export function Facts({ stacked, children }: { stacked?: boolean; children: ReactNode }) {
  return <dl className={stacked ? 'facts stacked' : 'facts'}>{children}</dl>
}

export function Fact({
  label,
  wide,
  fit,
  pre,
  children,
}: {
  label: string
  wide?: boolean
  fit?: boolean
  pre?: boolean
  children: ReactNode
}) {
  return (
    <div className={wide ? 'fact wide' : fit ? 'fact fit' : 'fact'}>
      <dt>{label}</dt>
      <dd className={pre ? 'pre' : undefined}>{children || <span className="muted">-</span>}</dd>
    </div>
  )
}
