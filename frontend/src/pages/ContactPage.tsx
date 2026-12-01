import { Users } from 'lucide-react'
import { useState } from 'react'
import { ContactForm } from '../components/ContactForm'
import { DealRow } from '../components/DealRow'
import { DealForm } from '../components/DealForm'
import { Fact, Facts } from '../components/Facts'
import { LinkedPanel } from '../components/LinkedPanel'
import { LogActivityForm } from '../components/LogActivityForm'
import { RecordLink } from '../components/RecordLink'
import { RecordPage } from '../components/RecordPage'
import { StatusPill } from '../components/StatusPill'
import { Timeline } from '../components/Timeline'
import type { Contact } from '../lib/api'
import { useList } from '../lib/queries'

function Deals({ contact }: { contact: Contact }) {
  const [adding, setAdding] = useState(false)
  const deals = useList('deals', { contact_id: contact.id, page_size: 200 })
  const defaults = {
    contact_id: contact.id,
    contact_name: contact.name,
    organization_id: contact.organization_id,
    organization_name: contact.organization_name,
  }
  return (
    <>
      <LinkedPanel
        title="Deals"
        total={deals.data?.total}
        addLabel="Add deal"
        onAdd={() => setAdding(true)}
        empty="No deals yet"
      >
        {deals.data?.items.map((d) => (
          <DealRow key={d.id} d={d} />
        ))}
      </LinkedPanel>
      <DealForm open={adding} onOpenChange={setAdding} defaults={defaults} />
    </>
  )
}

export function ContactPage() {
  return (
    <RecordPage
      kind="contacts"
      singular="Contact"
      plural="Contacts"
      icon={Users}
      form={ContactForm}
      facts={(c) => (
        <Facts>
          <Fact label="Email" fit>
            {c.email && (
              <a className="lk" href={`mailto:${c.email}`}>
                {c.email}
              </a>
            )}
          </Fact>
          <Fact label="Phone">{c.phone && <span className="num">{c.phone}</span>}</Fact>
          <Fact label="Job title">{c.job_title}</Fact>
          <Fact label="Status">
            <StatusPill status={c.status} />
          </Fact>
          <Fact label="Organization">
            <RecordLink
              kind="organizations"
              id={c.organization_id}
              name={c.organization_name}
              none="No organization"
            />
          </Fact>
        </Facts>
      )}
      left={(c) => <Deals contact={c} />}
      right={(c) => (
        <>
          <div className="panel">
            <LogActivityForm parentKind="contacts" parentId={c.id} />
          </div>
          <Timeline kind="contacts" id={c.id} />
        </>
      )}
    />
  )
}
