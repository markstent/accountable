import { Handshake, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DataTable, useTableParams, type Col } from '../components/DataTable'
import { DealForm } from '../components/DealForm'
import { EmptyState } from '../components/EmptyState'
import { LateLabel } from '../components/LateLabel'
import { PageHeader } from '../components/PageHeader'
import { RecordLink } from '../components/RecordLink'
import { StagePill } from '../components/StagePill'
import type { Deal } from '../lib/api'
import { date, money, percent } from '../lib/format'
import { useList } from '../lib/queries'

const columns: Col<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    sortable: true,
    cell: (d) => (
      <Link to={`/deals/${d.id}`} className="name-link">
        {d.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    sortable: true,
    hideBelow: 'sm',
    cell: (d) => <RecordLink kind="organizations" id={d.organization_id} name={d.organization_name} none="No organization" />,
  },
  {
    id: 'contact',
    header: 'Main contact',
    sortable: true,
    hideBelow: 'md',
    cell: (d) => <RecordLink kind="contacts" id={d.contact_id} name={d.contact_name} none="No contact" />,
  },
  { id: 'stage', header: 'Stage', sortable: true, cell: (d) => <StagePill stage={d.stage} /> },
  { id: 'value', header: 'Value', sortable: true, align: 'right', cell: (d) => <span className="num">{money(d.value_cents)}</span> },
  { id: 'probability', header: 'Probability', sortable: true, hideBelow: 'lg', cell: (d) => <span className="num">{percent(d.probability)}</span> },
  {
    id: 'close_date',
    header: 'Close date',
    sortable: true,
    cell: (d) =>
      d.close_date && (
        <span className="date-cell">
          <span className={d.is_late ? 'num late-date' : 'num'}>{date(d.close_date)}</span>
          {d.is_late && <LateLabel />}
        </span>
      ),
  },
]

export function Deals() {
  const t = useTableParams('close_date')
  const list = useList('deals', t.params)
  const [form, setForm] = useState<{ record?: Deal } | null>(null)
  const [doomed, setDoomed] = useState<Deal | null>(null)
  const add = () => setForm({})

  return (
    <>
      <PageHeader
        title="Deals"
        actions={
          <button type="button" className="btn" onClick={add}>
            <Plus size={16} aria-hidden="true" />
            Add deal
          </button>
        }
      />
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total ?? 0}
        isLoading={list.isLoading}
        searchPlaceholder="Search deals"
        defaultSort="close_date"
        onEdit={(record) => setForm({ record })}
        onDelete={setDoomed}
        emptyState={
          <EmptyState
            icon={Handshake}
            title="No deals yet"
            text="Add the deals you're working on."
            action={<button type="button" className="btn" onClick={add}>Add deal</button>}
          />
        }
        noResults={
          <EmptyState
            icon={Handshake}
            title={`No deals match "${t.q}"`}
            action={<button type="button" className="btn sec" onClick={() => t.set({ q: '', page: 1 })}>Clear search</button>}
          />
        }
      />
      <DealForm open={form !== null} onOpenChange={() => setForm(null)} record={form?.record} />
      {doomed && <ConfirmDelete kind="deals" id={doomed.id} name={doomed.name} open onOpenChange={() => setDoomed(null)} />}
    </>
  )
}
