import { Handshake } from 'lucide-react'
import { DealForm } from '../components/DealForm'
import { Fact, Facts } from '../components/Facts'
import { LateLabel } from '../components/LateLabel'
import { LogActivityForm } from '../components/LogActivityForm'
import { RecordLink } from '../components/RecordLink'
import { RecordPage } from '../components/RecordPage'
import { StagePill } from '../components/StagePill'
import { Timeline } from '../components/Timeline'
import { date, money, percent } from '../lib/format'

export function DealPage() {
  return (
    <RecordPage
      kind="deals"
      singular="Deal"
      plural="Deals"
      icon={Handshake}
      form={DealForm}
      factsIn="left"
      facts={(d) => (
        <Facts stacked>
          <Fact label="Stage">
            <StagePill stage={d.stage} />
          </Fact>
          <Fact label="Value">
            <span className="num">{money(d.value_cents)}</span>
          </Fact>
          <Fact label="Probability">
            <span className="num">{percent(d.probability)}</span>
          </Fact>
          <Fact label="Expected revenue">
            <span className="num">{money(d.expected_cents)}</span>
          </Fact>
          <Fact label="Close date">
            {d.close_date && (
              <span className="date-cell">
                <span className={d.is_late ? 'num late-date' : 'num'}>{date(d.close_date)}</span>
                {d.is_late && <LateLabel />}
              </span>
            )}
          </Fact>
          <Fact label="Organization">
            <RecordLink
              kind="organizations"
              id={d.organization_id}
              name={d.organization_name}
              none="No organization"
            />
          </Fact>
          <Fact label="Main contact">
            <RecordLink kind="contacts" id={d.contact_id} name={d.contact_name} none="No contact" />
          </Fact>
        </Facts>
      )}
      right={(d) => (
        <>
          <div className="panel">
            <LogActivityForm parentKind="deals" parentId={d.id} />
          </div>
          <Timeline kind="deals" id={d.id} />
        </>
      )}
    />
  )
}
