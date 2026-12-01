import { Building2, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DataTable, useTableParams, type Col } from '../components/DataTable'
import { EmptyState } from '../components/EmptyState'
import { OrganizationForm } from '../components/OrganizationForm'
import { PageHeader } from '../components/PageHeader'
import type { Organization } from '../lib/api'
import { count, websiteHref, websiteLabel } from '../lib/format'
import { useList } from '../lib/queries'

const columns: Col<Organization>[] = [
  {
    id: 'name',
    header: 'Name',
    sortable: true,
    cell: (o) => (
      <Link to={`/organizations/${o.id}`} className="name-link">
        {o.name}
      </Link>
    ),
  },
  { id: 'industry', header: 'Industry', sortable: true, hideBelow: 'md', cell: (o) => o.industry },
  {
    id: 'website',
    header: 'Website',
    sortable: true,
    hideBelow: 'lg',
    cell: (o) =>
      o.website && (
        <a className="lk" href={websiteHref(o.website)} target="_blank" rel="noreferrer">
          {websiteLabel(o.website)}
        </a>
      ),
  },
  {
    id: 'contacts',
    header: 'Contacts',
    sortable: true,
    align: 'right',
    cell: (o) => <span className="num">{count(o.contact_count)}</span>,
  },
  {
    id: 'open_deals',
    header: 'Open deals',
    sortable: true,
    align: 'right',
    cell: (o) => <span className="num">{count(o.open_deal_count)}</span>,
  },
]

export function Organizations() {
  const t = useTableParams('name')
  const list = useList('organizations', t.params)
  const [form, setForm] = useState<{ record?: Organization } | null>(null)
  const [doomed, setDoomed] = useState<Organization | null>(null)
  const add = () => setForm({})

  return (
    <>
      <PageHeader
        title="Organizations"
        actions={
          <button type="button" className="btn" onClick={add}>
            <Plus size={16} aria-hidden="true" />
            Add organization
          </button>
        }
      />
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total ?? 0}
        isLoading={list.isLoading}
        searchPlaceholder="Search organizations"
        defaultSort="name"
        onEdit={(record) => setForm({ record })}
        onDelete={setDoomed}
        emptyState={
          <EmptyState
            icon={Building2}
            title="No organizations yet"
            text="Add the companies you sell to."
            action={
              <button type="button" className="btn" onClick={add}>
                Add organization
              </button>
            }
          />
        }
        noResults={
          <EmptyState
            icon={Building2}
            title={`No organizations match "${t.q}"`}
            action={
              <button type="button" className="btn sec" onClick={() => t.set({ q: '', page: 1 })}>
                Clear search
              </button>
            }
          />
        }
      />
      <OrganizationForm
        open={form !== null}
        onOpenChange={() => setForm(null)}
        record={form?.record}
      />
      {doomed && (
        <ConfirmDelete
          kind="organizations"
          id={doomed.id}
          name={doomed.name}
          open
          onOpenChange={() => setDoomed(null)}
        />
      )}
    </>
  )
}
