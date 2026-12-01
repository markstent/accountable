import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toaster } from 'sonner'
import type { Column, Deal, Pipeline, Stage } from '../lib/api'
import { fakeApi, renderWithApp } from '../test-utils'
import { Board } from './Board'

const STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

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

function pipelineOf(deals: Deal[]): Pipeline {
  const columns: Column[] = STAGES.map((stage) => {
    const inStage = deals.filter((d) => d.stage === stage)
    return {
      stage,
      count: inStage.length,
      total_cents: inStage.reduce((n, d) => n + d.value_cents, 0),
      expected_cents: inStage.reduce((n, d) => n + d.expected_cents, 0),
      deals: inStage,
    }
  })
  return { open_total_cents: 200000, open_expected_cents: 20000, columns }
}

const twoDeals = () => [
  deal(1, 'new', {
    organization_name: 'Acme',
    contact_name: 'Ada Lovelace',
    close_date: '2026-03-05',
  }),
  deal(2, 'new'),
]

// jsdom lays nothing out, so give dnd-kit's keyboard sensor a grid: one column per stage, cards 100px apart.
function layOutBoard() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const stage = this.closest('[data-stage]')?.getAttribute('data-stage')
    // The page is the scroll area the keyboard sensor keeps the card inside.
    if (this === document.documentElement || this === document.body)
      return new DOMRect(0, 0, 2000, 1000)
    if (!stage) return new DOMRect()
    const x = STAGES.indexOf(stage as Stage) * 300
    if (this.classList.contains('cards')) return new DOMRect(x, 100, 280, 500)
    if (!this.classList.contains('card')) return new DOMRect()
    const row = Array.from(this.parentElement?.children ?? []).indexOf(this)
    return new DOMRect(x, 100 + row * 100, 280, 90)
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Board', () => {
  it('shows a busy board while loading, then every stage with its deals', async () => {
    fakeApi({ 'GET /pipeline': pipelineOf(twoDeals()) })
    const { container } = renderWithApp(<Board />)
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()

    const newColumn = await screen.findByRole('region', { name: 'New' })
    expect(within(newColumn).getByRole('link', { name: /Deal 1/ })).toHaveAttribute(
      'href',
      '/deals/1',
    )
    expect(within(newColumn).getByText('Ada Lovelace')).toBeInTheDocument()
    expect(within(newColumn).getByText('Acme')).toBeInTheDocument()
    expect(within(newColumn).getByText('5 Mar 2026')).toBeInTheDocument()
    expect(within(newColumn).getByText('No organization')).toBeInTheDocument()
    expect(within(newColumn).getByText('No contact')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Won' })).getByText('No deals')).toBeVisible()
    expect(screen.getAllByRole('region')).toHaveLength(6)
  })

  it('says so when the pipeline cannot load', async () => {
    fakeApi({})
    renderWithApp(<Board />)
    expect(await screen.findByText(/Can't load the pipeline/)).toBeInTheDocument()
  })

  it('reorders a card with the keyboard and saves it', async () => {
    const user = userEvent.setup()
    const calls = fakeApi({
      'GET /pipeline': pipelineOf(twoDeals()),
      'POST /deals/1/move': deal(1, 'qualified'),
    })
    renderWithApp(<Board />)
    layOutBoard()
    const card = await screen.findByRole('link', { name: /Deal 1/ })
    card.focus()
    await user.keyboard(' ')
    await user.keyboard('{ArrowDown}')
    expect(await screen.findByText('Deal 1 is over New, position 2')).toBeInTheDocument()
    await user.keyboard(' ')
    expect(await screen.findByText('Deal 1 moved to New, position 2')).toBeInTheDocument()
    await waitFor(() => expect(calls.some((c) => c.path === '/deals/1/move')).toBe(true))
    const move = calls.find((c) => c.path === '/deals/1/move')
    expect(move?.body).toEqual({ stage: 'new', above_id: 2, below_id: null })
  })

  it('moves a card to another column with the keyboard and saves it', async () => {
    const user = userEvent.setup()
    const calls = fakeApi({
      'GET /pipeline': pipelineOf([...twoDeals(), deal(3, 'qualified')]),
      'POST /deals/1/move': deal(1, 'qualified'),
    })
    renderWithApp(<Board />)
    layOutBoard()
    const card = await screen.findByRole('link', { name: /Deal 1/ })
    card.focus()
    await user.keyboard(' ')
    await user.keyboard('{ArrowRight}')
    expect(await screen.findByText('Deal 1 is over Qualified, position 1')).toBeInTheDocument()
    await user.keyboard(' ')
    await waitFor(() => expect(calls.some((c) => c.path === '/deals/1/move')).toBe(true))
    expect(calls.find((c) => c.path === '/deals/1/move')?.body).toEqual({
      stage: 'qualified',
      above_id: null,
      below_id: 3,
    })
  })

  it('puts the card back and tells the user when the move is not saved', async () => {
    const user = userEvent.setup()
    fakeApi({
      'GET /pipeline': pipelineOf(twoDeals()),
      'POST /deals/1/move': Response.json({ detail: 'boom' }, { status: 500 }),
    })
    renderWithApp(
      <>
        <Toaster />
        <Board />
      </>,
    )
    const card = await screen.findByRole('link', { name: /Deal 1/ })
    layOutBoard()
    card.focus()
    await user.keyboard(' ')
    await user.keyboard('{ArrowDown}')
    await user.keyboard(' ')
    expect(await screen.findByText(/The move wasn't saved/)).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'New' })).getAllByRole('link')[0],
    ).toHaveTextContent('Deal 1')
  })

  it('cancels a pickup with Escape', async () => {
    const user = userEvent.setup()
    const calls = fakeApi({ 'GET /pipeline': pipelineOf(twoDeals()) })
    renderWithApp(<Board />)
    const card = await screen.findByRole('link', { name: /Deal 1/ })
    card.focus()
    await user.keyboard(' ')
    await user.keyboard('{Escape}')
    expect(await screen.findByText('Moving Deal 1 was cancelled')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('does not save a card dropped where it started', async () => {
    const user = userEvent.setup()
    const calls = fakeApi({ 'GET /pipeline': pipelineOf(twoDeals()) })
    renderWithApp(<Board />)
    layOutBoard()
    const card = await screen.findByRole('link', { name: /Deal 1/ })
    card.focus()
    await user.keyboard(' ')
    await user.keyboard(' ')
    expect(await screen.findByText('Deal 1 moved to New, position 1')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('puts a card back when the pickup is cancelled in another column', async () => {
    const user = userEvent.setup()
    const calls = fakeApi({ 'GET /pipeline': pipelineOf([...twoDeals(), deal(3, 'qualified')]) })
    renderWithApp(<Board />)
    layOutBoard()
    const card = await screen.findByRole('link', { name: /Deal 1/ })
    card.focus()
    await user.keyboard(' ')
    await user.keyboard('{ArrowRight}')
    await user.keyboard('{ArrowLeft}')
    await user.keyboard('{Escape}')
    expect(await screen.findByText('Moving Deal 1 was cancelled')).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'New' })).getByRole('link', { name: /Deal 1/ }),
    ).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('draws a long column in windows of 200 cards', async () => {
    const callbacks: IntersectionObserverCallback[] = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          callbacks.push(callback)
        }
        observe() {}
        disconnect() {}
      },
    )
    const many = Array.from({ length: 205 }, (_, i) => deal(i + 1, 'new'))
    fakeApi({ 'GET /pipeline': pipelineOf(many) })
    renderWithApp(<Board />)
    const column = await screen.findByRole('region', { name: 'New' })
    expect(within(column).getAllByRole('link')).toHaveLength(200)

    act(() => {
      callbacks.at(-1)?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as never)
    })
    await waitFor(() => expect(within(column).getAllByRole('link')).toHaveLength(205))
  })
})
