import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deal, pipeline } from '../test-data'
import { fakeApi, renderWithApp } from '../test-utils'
import { Pipeline } from './Pipeline'

const show = () => renderWithApp(<Pipeline />, { route: '/pipeline', path: '/pipeline' })

const first = deal({ id: 1, name: 'Fleet renewal', stage: 'new', position: 0 })
const second = deal({ id: 2, name: 'Depot', stage: 'new', position: 1 })

/** jsdom has no layout, so lay the board out as a grid: a column of 300px per stage, a card of 100px per row. */
function layOutBoardAsGrid() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const column = this.closest('[data-stage]')
    const left = column ? [...(column.parentElement?.children ?? [])].indexOf(column) * 300 : 0
    const top = this.matches('.card')
      ? Number(this.closest('[data-index]')?.getAttribute('data-index') ?? 0) * 100
      : 0
    const height = this.matches('.card') ? 90 : 1000
    return new DOMRect(left, top, 280, height)
  })
}

afterEach(() => vi.restoreAllMocks())

describe('Pipeline page', () => {
  it('shows the totals and a column per stage', async () => {
    fakeApi({ 'GET /pipeline': pipeline([first, deal({ id: 3, name: 'Old win', stage: 'won' })]) })
    show()
    expect(await screen.findByRole('region', { name: 'Won' })).toBeInTheDocument()
    expect(screen.getByText('$97,000')).toBeInTheDocument()
    expect(screen.getByText('$48,500', { selector: 'b' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'New' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'New' })).getByText('Fleet renewal'),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Won' })).getByRole('link', {
        name: /View all in Deals/,
      }),
    ).toHaveAttribute('href', '/deals?stage=won&sort=close_date&dir=desc')
  })

  it('shows a loading board, then an error when the server is unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    )
    const { container } = show()
    expect(container.querySelector('.board[aria-busy="true"]')).not.toBeNull()
    expect(await screen.findByText(/Can't load the pipeline/)).toBeInTheDocument()
  })

  it('adds a deal straight into a column', async () => {
    fakeApi({
      'GET /pipeline': pipeline([]),
      'GET /lookups/organizations': [],
      'GET /lookups/contacts': [],
    })
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Add deal to Qualified' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Add deal')
  })

  it('moves a card with the keyboard and tells the server where', async () => {
    layOutBoardAsGrid()
    const calls = fakeApi({
      'GET /pipeline': pipeline([first, second]),
      'POST /deals/1/move': first,
    })
    show()
    const card = await screen.findByRole('link', { name: /Fleet renewal/ })
    card.focus()
    await userEvent.keyboard(' ')
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.keyboard(' ')
    await waitFor(() => expect(calls.some((c) => c.path === '/deals/1/move')).toBe(true))
    expect(calls.find((c) => c.path === '/deals/1/move')?.body).toMatchObject({
      stage: 'new',
      above_id: 2,
    })
  })
})
