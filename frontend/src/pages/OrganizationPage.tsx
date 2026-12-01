import { Building2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ContactForm } from '../components/ContactForm'
import { DealForm } from '../components/DealForm'
import { Fact, Facts } from '../components/Facts'
import { DealRow } from '../components/DealRow'
import { LinkedPanel } from '../components/LinkedPanel'
import { OrganizationForm } from '../components/OrganizationForm'
import { RecordPage } from '../components/RecordPage'
import { StatusPill } from '../components/StatusPill'
import { Timeline } from '../components/Timeline'
import type { Organization } from '../lib/api'
import { websiteHref, websiteLabel } from '../lib/format'
import { useList } from '../lib/queries'

function Linked({ organization }: { organization: Organization }) {
  const [adding, setAdding] = useState<'contact' | 'deal' | null>(null)
  const contacts = useList('contacts', {
    organization_id: organization.id,
    sort: 'name',
    page_size: 200,
  })
  const deals = useList('deals', { organization_id: organization.id, page_size: 200 })
  const defaults = { organization_id: organization.id, organization_name: organization.name }
  return (
    <>
      <LinkedPanel
        title="Contacts"
        total={contacts.data?.total}
        addLabel="Add contact"
        onAdd={() => setAdding('contact')}
        empty="No contacts yet"
      >
        {contacts.data?.items.map((c) => (
          <li key={c.id} className="lrow">
            <Link to={`/contacts/${c.id}`} className="t1">
              {c.name}
            </Link>
            <span className="t2">{c.job_title}</span>
            <StatusPill status={c.status} />
          </li>
        ))}
      </LinkedPanel>
      <LinkedPanel
        title="Deals"
        total={deals.data?.total}
        addLabel="Add deal"
        onAdd={() => setAdding('deal')}
        empty="No deals yet"
      >
        {deals.data?.items.map((d) => (
          <DealRow key={d.id} d={d} />
        ))}
      </LinkedPanel>
      <ContactForm
        open={adding === 'contact'}
        onOpenChange={() => setAdding(null)}
        defaults={defaults}
      />
      <DealForm open={adding === 'deal'} onOpenChange={() => setAdding(null)} defaults={defaults} />
    </>
  )
}

export function OrganizationPage() {
  return (
    <RecordPage
      kind="organizations"
      singular="Organization"
      plural="Organizations"
      icon={Building2}
      form={OrganizationForm}
      facts={(o) => (
        <Facts>
          <Fact label="Website" fit>
            {o.website && (
              <a className="lk" href={websiteHref(o.website)} target="_blank" rel="noreferrer">
                {websiteLabel(o.website)}
              </a>
            )}
          </Fact>
          <Fact label="Industry">{o.industry}</Fact>
          {o.notes && (
            <Fact label="Notes" wide pre>
              {o.notes}
            </Fact>
          )}
        </Facts>
      )}
      left={(o) => <Linked organization={o} />}
      right={(o) => <Timeline kind="organizations" id={o.id} />}
    />
  )
}
