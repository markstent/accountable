import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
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

  it('asks for more cards when the sentinel scrolls near', () => {
    let notify: IntersectionObserverCallback = () => {}
    const disconnect = vi.fn()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          notify = callback
        }
        observe() {}
        disconnect = disconnect
      },
    )
    const onNearEnd = vi.fn()
    const { unmount } = renderWithApp(
      <Column
        column={columnOf('new', [deal(1, 'new')])}
        openTotal={100000}
        more
        step={1}
        onNearEnd={onNearEnd}
      />,
    )
    notify([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver)
    expect(onNearEnd).not.toHaveBeenCalled()
    notify([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    expect(onNearEnd).toHaveBeenCalledOnce()
    unmount()
    expect(disconnect).toHaveBeenCalled()
  })

  describe('scrolled far past the drawn cards', () => {
    const three = columnOf('new', [deal(1, 'new'), deal(2, 'new'), deal(3, 'new')])

    it('lets go of the cards far below the screen', async () => {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 10000))
      const onFarBelow = vi.fn()
      renderWithApp(<Column column={three} openTotal={300000} step={1} onFarBelow={onFarBelow} />)
      window.dispatchEvent(new Event('scroll'))
      await waitFor(() => expect(onFarBelow).toHaveBeenCalledWith(1))
    })

    it('keeps the focused card drawn', async () => {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 10000))
      const onFarBelow = vi.fn()
      renderWithApp(<Column column={three} openTotal={300000} step={1} onFarBelow={onFarBelow} />)
      screen.getByRole('link', { name: /Deal 3/ }).focus()
      window.dispatchEvent(new Event('scroll'))
      await waitFor(() => expect(onFarBelow).toHaveBeenCalledWith(3))
    })

    it('does nothing while the cards are still near', async () => {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100))
      const onFarBelow = vi.fn()
      renderWithApp(<Column column={three} openTotal={300000} step={1} onFarBelow={onFarBelow} />)
      window.dispatchEvent(new Event('scroll'))
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(onFarBelow).not.toHaveBeenCalled()
    })
  })
})
