import { Handshake, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DataTable, useTableParams, type Col } from '../components/DataTable'
import { DealForm } from '../components/DealForm'
import { EmptyState } from '../components/EmptyState'
import { LateLabel } from '../components/LateLabel'
import { PageHeader } from '../components/PageHeader'
import { RecordLink } from '../components/RecordLink'
import { Segmented } from '../components/Segmented'
import { StagePill } from '../components/StagePill'
import type { Deal, Stage } from '../lib/api'
import { date, money, percent } from '../lib/format'
import { useList } from '../lib/queries'
import { STAGES } from '../lib/stages'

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
    cell: (d) => (
      <RecordLink
        kind="organizations"
        id={d.organization_id}
        name={d.organization_name}
        none="No organization"
      />
    ),
  },
  {
    id: 'contact',
    header: 'Main contact',
    sortable: true,
    hideBelow: 'md',
    cell: (d) => (
      <RecordLink kind="contacts" id={d.contact_id} name={d.contact_name} none="No contact" />
    ),
  },
  { id: 'stage', header: 'Stage', sortable: true, cell: (d) => <StagePill stage={d.stage} /> },
  {
    id: 'value',
    header: 'Value',
    sortable: true,
    align: 'right',
    cell: (d) => <span className="num">{money(d.value_cents)}</span>,
  },
  {
    id: 'probability',
    header: 'Probability',
    sortable: true,
    hideBelow: 'lg',
    cell: (d) => <span className="num">{percent(d.probability)}</span>,
  },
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

const isStage = (s: string | null): s is Stage => STAGES.some((x) => x.key === s)
const STAGE_OPTIONS = [
  { value: 'all' as const, label: 'All' },
  ...STAGES.map((s) => ({ value: s.key, label: s.label })),
]

export function Deals() {
  const t = useTableParams('close_date')
  const [sp, setSp] = useSearchParams()
  const stage = isStage(sp.get('stage')) ? (sp.get('stage') as Stage) : undefined
  const list = useList('deals', { ...t.params, stage })
  const [form, setForm] = useState<{ record?: Deal } | null>(null)
  const [doomed, setDoomed] = useState<Deal | null>(null)
  const add = () => setForm({})

  const setStage = (next: Stage | 'all') => {
    const params = new URLSearchParams(sp)
    if (next === 'all') params.delete('stage')
    else params.set('stage', next)
    params.delete('page')
    setSp(params)
  }
  const clearFilters = () => {
    const params = new URLSearchParams(sp)
    for (const key of ['q', 'stage', 'page']) params.delete(key)
    setSp(params)
  }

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
        toolbar={
          <Segmented
            label="Stage"
            value={stage ?? 'all'}
            options={STAGE_OPTIONS}
            onChange={setStage}
          />
        }
        filtered={!!stage}
        emptyState={
          <EmptyState
            icon={Handshake}
            title="No deals yet"
            text="Add the deals you're working on."
            action={
              <button type="button" className="btn" onClick={add}>
                Add deal
              </button>
            }
          />
        }
        noResults={
          <EmptyState
            icon={Handshake}
            title={t.q ? `No deals match "${t.q}"` : 'No deals match this filter'}
            action={
              <button type="button" className="btn sec" onClick={clearFilters}>
                {stage ? 'Clear filters' : 'Clear search'}
              </button>
            }
          />
        }
      />
      <DealForm open={form !== null} onOpenChange={() => setForm(null)} record={form?.record} />
      {doomed && (
        <ConfirmDelete
          kind="deals"
          id={doomed.id}
          name={doomed.name}
          open
          onOpenChange={() => setDoomed(null)}
        />
      )}
    </>
  )
}
