import { format } from 'date-fns'
import { AddDealButton } from '../components/AddDealButton'
import { PageHeader } from '../components/PageHeader'
import { Funnel } from '../dashboard/Funnel'
import { FollowUps } from '../dashboard/FollowUps'
import { RecentActivity } from '../dashboard/RecentActivity'
import { RevenueChart } from '../dashboard/RevenueChart'
import { Tiles } from '../dashboard/Tiles'
import { WonLostChart } from '../dashboard/WonLostChart'
import { useDashboard } from '../lib/queries'

/** The same grid as the loaded page, so nothing jumps when the figures arrive. */
function Skeleton() {
  const panel = (key: string, tall = false) => (
    <div className={tall ? 'panel dash-skel tall' : 'panel dash-skel'} key={key}>
      <span className="skel" />
      <span className="skel" />
    </div>
  )
  return (
    <div aria-busy="true">
      <div className="tiles">{[0, 1, 2, 3].map((i) => panel(`t${i}`))}</div>
      <div className="row2">{[0, 1].map((i) => panel(`r${i}`, true))}</div>
      <div className="row3">{[0, 1, 2].map((i) => panel(`s${i}`, true))}</div>
    </div>
  )
}

export function Dashboard() {
  const { data, isError } = useDashboard()
  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={<p className="greet">{format(new Date(), 'EEEE, d MMMM')}</p>}
        actions={<AddDealButton />}
      />
      {isError ? (
        <p className="muted">Can't load the dashboard. Is Accountable still running?</p>
      ) : !data ? (
        <Skeleton />
      ) : (
        <>
          <Tiles d={data} />
          <section className="row2">
            <RevenueChart months={data.months} />
            <Funnel steps={data.funnel} />
          </section>
          <section className="row3">
            <WonLostChart months={data.months} />
            <FollowUps overdue={data.follow_ups.overdue} upcoming={data.follow_ups.upcoming} />
            <RecentActivity items={data.recent} />
          </section>
        </>
      )}
    </>
  )
}
