import { useEffect, type ReactNode } from 'react'

export function PageHeader({
  title,
  subtitle,
  actions,
  crumb,
}: {
  title: string
  /** Small line above the title, such as a link back to the table. */
  crumb?: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  useEffect(() => {
    document.title = `${title} - Accountable`
  }, [title])
  return (
    <div className="head">
      <div>
        {crumb}
        <h1>{title}</h1>
        {subtitle}
      </div>
      {actions}
    </div>
  )
}
