import { AddDealButton } from '../components/AddDealButton'
import { PageHeader } from '../components/PageHeader'
import { money } from '../lib/format'
import { usePipeline } from '../lib/queries'
import { Board } from '../pipeline/Board'

export function Pipeline() {
  const { data } = usePipeline()
  return (
    <>
      <PageHeader
        title="Pipeline"
        actions={
          <div className="stats">
            <div className="stat">
              <span>Open pipeline</span>
              <b>{data ? money(data.open_total_cents) : ' '}</b>
            </div>
            <div className="stat">
              <span>Expected revenue</span>
              <b>{data ? money(data.open_expected_cents) : ' '}</b>
            </div>
            <AddDealButton />
          </div>
        }
      />
      <Board />
    </>
  )
}
