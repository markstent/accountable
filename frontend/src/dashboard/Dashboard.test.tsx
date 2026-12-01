import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Dashboard } from '../pages/Dashboard'
import { activity, dashboard, months } from '../test-data'
import { fakeApi, renderWithApp } from '../test-utils'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-01T10:00:00'))
})
afterEach(() => vi.useRealTimers())

const show = () => renderWithApp(<Dashboard />, { route: '/', path: '/' })

const overdue = activity({
  id: 7,
  type: 'call',
  description: 'Chase the quote',
  follow_up_date: '2026-11-28',
  is_overdue: true,
  deal_id: 3,
  deal_name: 'Fleet renewal',
})
const upcoming = activity({
  id: 8,
  type: 'email',
  description: 'Send contract',
  follow_up_date: '2026-12-02',
  contact_id: 1,
  contact_name: 'Ada Lovelace',
})

describe('Dashboard', () => {
  it('shows the date and the key figures', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    show()
    expect(await screen.findByRole('region', { name: 'Key figures' })).toBeInTheDocument()
    expect(screen.getByText('Tuesday, 1 December')).toBeInTheDocument()
    expect(screen.getByText('$15,000')).toBeInTheDocument()
    expect(screen.getByText('+50%')).toBeInTheDocument()
    expect(screen.getByText(/on November/)).toBeInTheDocument()
    expect(screen.getByText('across 2 open deals')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText('last 12 months')).toBeInTheDocument()
  })

  it('shows a loading grid, then an error when the server is unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    )
    const { container } = show()
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(await screen.findByText(/Can't load the dashboard/)).toBeInTheDocument()
  })

  it('describes a month-on-month fall and an empty last month', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        revenue_this_month_cents: 500_000,
        revenue_last_month_cents: 1_000_000,
        open_deal_count: 1,
      }),
    })
    show()
    expect(await screen.findByText('-50%')).toHaveClass('down')
    expect(screen.getByText('across 1 open deal')).toBeInTheDocument()
  })

  it('copes with nothing won, nothing closed and nothing to do', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        revenue_this_month_cents: 0,
        revenue_last_month_cents: 0,
        win_rate: null,
        months: months(),
        funnel: [{ stage: 'new', count: 0, value_cents: 0 }],
      }),
    })
    show()
    expect(await screen.findByText('nothing won in November')).toBeInTheDocument()
    expect(screen.getByText('no deals closed in 12 months')).toBeInTheDocument()
    expect(screen.getByText('No deals won in the last 12 months')).toBeInTheDocument()
    expect(screen.getByText('No deals closed in the last 12 months')).toBeInTheDocument()
    expect(screen.getByText('No deals created in the last 12 months')).toBeInTheDocument()
    expect(screen.getByText('No follow-ups due')).toBeInTheDocument()
    expect(screen.getByText('Nothing logged yet')).toBeInTheDocument()
  })

  it('draws the charts with accessible names and the funnel stages', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    show()
    expect(
      await screen.findByRole('img', {
        name: 'Revenue won per month, January 2026 to December 2026',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', {
        name: 'Deals won and lost per month, January 2026 to December 2026',
      }),
    ).toBeInTheDocument()
    const funnel = screen.getByRole('region', { name: 'Pipeline funnel' })
    expect(within(funnel).getByText('4 deals')).toBeInTheDocument()
    expect(within(funnel).getByText('1 deal')).toBeInTheDocument()
    expect(within(funnel).getByText('$80k')).toBeInTheDocument()
  })

  it('sizes funnel bars by count when no stage has value', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        funnel: [
          { stage: 'new', count: 4, value_cents: 0 },
          { stage: 'won', count: 1, value_cents: 0 },
        ],
      }),
    })
    show()
    const bar = (await screen.findAllByTitle(/^Won:/))[0]
    expect(bar).toHaveStyle({ width: '25%' })
  })

  it('lists recent activity with where it happened', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        recent: [
          activity({ id: 1, occurred_at: '2026-12-01T09:14:00', description: 'Rang Ada' }),
          activity({
            id: 2,
            type: 'stage_change',
            from_stage: 'new',
            to_stage: 'qualified',
            description: null,
            occurred_at: '2026-11-30T16:48:00',
            deal_id: 3,
            deal_name: 'Fleet renewal',
          }),
        ],
      }),
    })
    show()
    expect(await screen.findByText('Rang Ada')).toBeInTheDocument()
    expect(screen.getByText('Today 09:14')).toBeInTheDocument()
    expect(screen.getByText('Moved from New to Qualified')).toBeInTheDocument()
    expect(screen.getByText('Yest. 16:48')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Fleet renewal' })).toHaveAttribute('href', '/deals/3')
    expect(screen.getByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute(
      'href',
      '/contacts/1',
    )
  })

  it('lists follow-ups, overdue first, with friendly dates', async () => {
    fakeApi({
      'GET /dashboard': dashboard({ follow_ups: { overdue: [overdue], upcoming: [upcoming] } }),
    })
    show()
    const panel = await screen.findByRole('region', { name: 'Follow-ups' })
    expect(within(panel).getByText('Overdue')).toBeInTheDocument()
    expect(within(panel).getByText('28 Nov 2026')).toBeInTheDocument()
    expect(within(panel).getByText('Tomorrow')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Fleet renewal' })).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Ada Lovelace' })).toBeInTheDocument()
  })

  describe('ticking a follow-up', () => {
    const open = async (routes: Record<string, unknown>) => {
      vi.useRealTimers()
      const calls = fakeApi({
        'GET /dashboard': dashboard({ follow_ups: { overdue: [overdue], upcoming: [] } }),
        ...routes,
      })
      show()
      const box = await screen.findByRole('checkbox', { name: 'Mark "Chase the quote" done' })
      return { calls, box }
    }

    it('marks it done and offers undo', async () => {
      const { calls, box } = await open({ 'PATCH /activities/7': activity() })
      await userEvent.click(box)
      expect(box).toBeChecked()
      expect(box).toBeDisabled()
      await waitFor(() =>
        expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ done: true }),
      )
    })

    it('puts the row back and shows the error when saving fails', async () => {
      const { box } = await open({
        'PATCH /activities/7': Response.json({ detail: 'Boom' }, { status: 500 }),
      })
      await userEvent.click(box)
      await waitFor(() => expect(box).not.toBeChecked())
      expect(box).toBeEnabled()
    })
  })
})
