import { Plus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ContactForm } from '../components/ContactForm'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DataTable, useTableParams, type Col } from '../components/DataTable'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { RecordLink } from '../components/RecordLink'
import { Segmented } from '../components/Segmented'
import { STATUS_LABELS, StatusPill } from '../components/StatusPill'
import type { Contact, Status } from '../lib/api'
import { useList } from '../lib/queries'

const columns: Col<Contact>[] = [
  {
    id: 'name',
    header: 'Name',
    sortable: true,
    cell: (c) => (
      <Link to={`/contacts/${c.id}`} className="name-link">
        {c.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    sortable: true,
    cell: (c) => (
      <RecordLink
        kind="organizations"
        id={c.organization_id}
        name={c.organization_name}
        none="No organization"
      />
    ),
  },
  {
    id: 'job_title',
    header: 'Job title',
    sortable: true,
    hideBelow: 'lg',
    cell: (c) => c.job_title,
  },
  {
    id: 'email',
    header: 'Email',
    sortable: true,
    hideBelow: 'lg',
    cell: (c) =>
      c.email && (
        <a className="lk" href={`mailto:${c.email}`}>
          {c.email}
        </a>
      ),
  },
  {
    id: 'phone',
    header: 'Phone',
    sortable: true,
    hideBelow: 'lg',
    cell: (c) => c.phone && <span className="num">{c.phone}</span>,
  },
  { id: 'status', header: 'Status', sortable: true, cell: (c) => <StatusPill status={c.status} /> },
]

const isStatus = (s: string | null): s is Status =>
  s === 'lead' || s === 'qualified' || s === 'customer'

export function Contacts() {
  const t = useTableParams('name')
  const [sp, setSp] = useSearchParams()
  const status = isStatus(sp.get('status')) ? (sp.get('status') as Status) : undefined
  const list = useList('contacts', { ...t.params, status })
  const [form, setForm] = useState<{ record?: Contact } | null>(null)
  const [doomed, setDoomed] = useState<Contact | null>(null)
  const add = () => setForm({})

  const clearFilters = () => {
    const params = new URLSearchParams(sp)
    for (const key of ['q', 'status', 'page']) params.delete(key)
    setSp(params)
  }
  const setStatus = (next: Status | 'all') => {
    const params = new URLSearchParams(sp)
    if (next === 'all') params.delete('status')
    else params.set('status', next)
    params.delete('page')
    setSp(params)
  }
  const counts = list.data?.status_counts
  const options = (['all', 'lead', 'qualified', 'customer'] as const).map((value) => ({
    value,
    label: value === 'all' ? 'All' : STATUS_LABELS[value],
    count: counts?.[value],
  }))

  return (
    <>
      <PageHeader
        title="Contacts"
        actions={
          <button type="button" className="btn" onClick={add}>
            <Plus size={16} aria-hidden="true" />
            Add contact
          </button>
        }
      />
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total ?? 0}
        isLoading={list.isLoading}
        searchPlaceholder="Search contacts"
        defaultSort="name"
        onEdit={(record) => setForm({ record })}
        onDelete={setDoomed}
        toolbar={
          <Segmented
            label="Status"
            value={status ?? 'all'}
            options={options}
            onChange={setStatus}
          />
        }
        filtered={!!status}
        emptyState={
          <EmptyState
            icon={Users}
            title="No contacts yet"
            text="Add the people you sell to."
            action={
              <button type="button" className="btn" onClick={add}>
                Add contact
              </button>
            }
          />
        }
        noResults={
          <EmptyState
            icon={Users}
            title={t.q ? `No contacts match "${t.q}"` : 'No contacts match this filter'}
            action={
              <button type="button" className="btn sec" onClick={clearFilters}>
                {status ? 'Clear filters' : 'Clear search'}
              </button>
            }
          />
        }
      />
      <ContactForm open={form !== null} onOpenChange={() => setForm(null)} record={form?.record} />
      {doomed && (
        <ConfirmDelete
          kind="contacts"
          id={doomed.id}
          name={doomed.name}
          open
          onOpenChange={() => setDoomed(null)}
        />
      )}
    </>
  )
}
