import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Column as ColumnData, Deal, Stage } from '../lib/api'
import { fakeApi, renderWithApp } from '../test-utils'
import { Column } from './Column'

const deal = (id: number, stage: Stage, over: Partial<Deal> = {}): Deal => ({
  id,
  name: `Deal ${id}`,
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage,
  value_cents: 100000,
  probability: 10,
  expected_cents: 10000,
  close_date: null,
  is_late: false,
  position: id,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...over,
})

const columnOf = (stage: Stage, deals: Deal[]): ColumnData => ({
  stage,
  count: deals.length,
  total_cents: deals.length * 100000,
  expected_cents: deals.length * 10000,
  deals,
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Column', () => {
  it('shows an open stage with its totals and share of the open pipeline', () => {
    renderWithApp(
      <Column column={columnOf('qualified', [deal(1, 'qualified')])} openTotal={400000} />,
    )
    const column = screen.getByRole('region', { name: 'Qualified' })
    expect(within(column).getByLabelText('1 deals')).toHaveTextContent('1')
    expect(within(column).getAllByText('$1,000')).toHaveLength(2)
    expect(within(column).getByText('Expected $100')).toBeInTheDocument()
    expect(within(column).getByText('25%')).toBeInTheDocument()
  })

  it('shows 0% when nothing is open', () => {
    renderWithApp(<Column column={columnOf('new', [])} openTotal={0} />)
    expect(screen.getByText('0%')).toBeInTheDocument()
    expect(screen.getByText('No deals')).toBeInTheDocument()
  })

  it('shows a closed stage as the last 90 days with a link to all of them', () => {
    renderWithApp(<Column column={columnOf('won', [deal(1, 'won')])} openTotal={100000} />)
    expect(screen.getByText('90 days')).toBeInTheDocument()
    expect(screen.getByText('Closed in the last 90 days')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View all in Deals/ })).toHaveAttribute(
      'href',
      '/deals?stage=won&sort=close_date&dir=desc',
    )
  })

  it('flags late deals', () => {
    renderWithApp(
      <Column
        column={columnOf('new', [deal(1, 'new', { is_late: true, close_date: '2020-01-01' })])}
        openTotal={100000}
      />,
    )
    expect(screen.getByText('Late')).toBeInTheDocument()
  })

  it('opens the add deal form for its own stage', async () => {
    const user = userEvent.setup()
    fakeApi({})
    renderWithApp(<Column column={columnOf('proposal', [])} openTotal={0} />)
    await user.click(screen.getByRole('button', { name: 'Add deal to Proposal' }))
    expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
  })

  describe('with a long list', () => {
    const many = columnOf(
      'new',
      Array.from({ length: 500 }, (_, i) => deal(i + 1, 'new')),
    )
    const scrollTo = (y: number) => {
      vi.stubGlobal('scrollY', y)
      act(() => {
        window.dispatchEvent(new Event('scroll'))
      })
    }
    beforeEach(() => {
      // jsdom lays nothing out, so every card would measure 0px tall and a whole column would fit on screen.
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(120)
    })
    const drawnNames = () => screen.queryAllByRole('link', { name: /^Deal / })

    it('keeps the held card drawn when it is far outside the drawn range', () => {
      renderWithApp(<Column column={many} openTotal={100000} held={400} />)
      expect(screen.getByRole('link', { name: /Deal 400\b/ })).toBeInTheDocument()
      expect(drawnNames().length).toBeLessThanOrEqual(41)
    })

    it('keeps the focused card drawn when the page scrolls away from it', async () => {
      renderWithApp(<Column column={many} openTotal={100000} />)
      screen.getByRole('link', { name: /Deal 1\b/ }).focus()
      scrollTo(30000)
      await waitFor(() => expect(screen.queryByRole('link', { name: /Deal 2\b/ })).toBeNull())
      expect(screen.getByRole('link', { name: /Deal 1\b/ })).toHaveFocus()
    })

    it('lets go of a card that loses focus once the page has scrolled away', async () => {
      renderWithApp(<Column column={many} openTotal={100000} />)
      const first = screen.getByRole('link', { name: /Deal 1\b/ })
      first.focus()
      scrollTo(30000)
      first.blur()
      await waitFor(() => expect(screen.queryByRole('link', { name: /Deal 1\b/ })).toBeNull())
    })
  })
})
