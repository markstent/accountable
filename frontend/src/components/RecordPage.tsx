import { Pencil, Trash2, type LucideIcon } from 'lucide-react'
import { useState, type ComponentType, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError, type Kind, type RecordOf } from '../lib/api'
import { useRecord } from '../lib/queries'
import { ConfirmDelete } from './ConfirmDelete'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'

type FormProps<K extends Kind> = {
  open: boolean
  onOpenChange: (open: boolean) => void
  record?: RecordOf[K]
}

/**
 * What the three record pages share: loading, "not found", the header with Edit and Delete,
 * the facts panel and the two columns (linked records on the left, timeline on the right).
 * `factsIn="left"` puts the facts in the left column when there are no linked records.
 */
export function RecordPage<K extends Kind>({
  kind,
  singular,
  plural,
  icon,
  form: Form,
  facts,
  factsIn = 'header',
  left,
  right,
}: {
  kind: K
  singular: string
  plural: string
  icon: LucideIcon
  form: ComponentType<FormProps<K>>
  facts: (r: RecordOf[K]) => ReactNode
  factsIn?: 'header' | 'left'
  left?: (r: RecordOf[K]) => ReactNode
  right: (r: RecordOf[K]) => ReactNode
}) {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  // Once deleted, stop watching the record, or it would be fetched again and answer 404.
  const [gone, setGone] = useState(false)
  const { data: record, error, isLoading } = useRecord(kind, gone ? undefined : id)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  if (gone) return null
  if (isLoading) {
    return (
      <div className="head">
        <span className="skel" style={{ width: 240, height: 30 }} />
      </div>
    )
  }
  if (!record) {
    const missing = error instanceof ApiError && error.status === 404
    return (
      <>
        <PageHeader title={missing ? `${singular} not found` : "Couldn't load this page"} />
        <div className="panel">
          <EmptyState
            icon={icon}
            title={
              missing
                ? `This ${singular.toLowerCase()} doesn't exist or was deleted`
                : (error?.message ?? 'Something went wrong')
            }
            action={
              <Link to={`/${kind}`} className="btn">
                Back to {plural}
              </Link>
            }
          />
        </div>
      </>
    )
  }

  const factsPanel = <div className="panel">{facts(record)}</div>
  return (
    <>
      <PageHeader
        title={record.name}
        crumb={
          <Link to={`/${kind}`} className="crumb">
            {plural}
          </Link>
        }
        actions={
          <div className="head-actions">
            <button type="button" className="btn sec" onClick={() => setEditing(true)}>
              <Pencil size={15} aria-hidden="true" />
              Edit
            </button>
            <button type="button" className="btn sec danger-text" onClick={() => setDeleting(true)}>
              <Trash2 size={15} aria-hidden="true" />
              Delete
            </button>
          </div>
        }
      />
      {factsIn === 'header' && factsPanel}
      <div className="rec-cols">
        <div className="col-stack">
          {factsIn === 'left' && factsPanel}
          {left?.(record)}
        </div>
        <div className="col-stack">{right(record)}</div>
      </div>
      <Form open={editing} onOpenChange={setEditing} record={record} />
      <ConfirmDelete
        kind={kind}
        id={record.id}
        name={record.name}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => {
          setGone(true)
          void navigate(`/${kind}`)
        }}
      />
    </>
  )
}
