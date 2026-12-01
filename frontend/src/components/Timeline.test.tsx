import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Activity } from '../lib/api'
import { fakeApi, renderWithApp } from '../test-utils'
import { Timeline } from './Timeline'

const base: Activity = {
  id: 1,
  type: 'note',
  description: 'Left a note',
  occurred_at: '2026-11-30T10:00:00',
  follow_up_date: null,
  done: false,
  from_stage: null,
  to_stage: null,
  contact_id: null,
  contact_name: null,
  deal_id: null,
  deal_name: null,
  is_overdue: false,
}
const item = (patch: Partial<Activity>): Activity => ({ ...base, ...patch })
const timeline = (items: Activity[], has_more = false) => ({ items, total: items.length, has_more })

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 30, 12, 0) }))
afterEach(() => vi.useRealTimers())

describe('Timeline', () => {
  it('says when nothing is logged', async () => {
    fakeApi({ 'GET /deals/2/timeline': timeline([]) })
    renderWithApp(<Timeline kind="deals" id={2} />)
    expect(await screen.findByText('Nothing logged yet')).toBeInTheDocument()
  })

  it('shows the error when it cannot load', async () => {
    fakeApi({ 'GET /deals/2/timeline': Response.json({ detail: 'Broken' }, { status: 500 }) })
    renderWithApp(<Timeline kind="deals" id={2} />)
    expect(await screen.findByText('Broken')).toBeInTheDocument()
  })

  it('groups entries by day and words stage changes', async () => {
    fakeApi({
      'GET /deals/2/timeline': timeline([
        item({ id: 1, description: 'Today one' }),
        item({ id: 2, description: 'Today two', occurred_at: '2026-11-30T09:00:00', type: 'call' }),
        item({
          id: 3,
          type: 'stage_change',
          from_stage: 'new',
          to_stage: 'qualified',
          occurred_at: '2026-11-29T09:00:00',
        }),
        item({ id: 4, description: 'Old', occurred_at: '2026-11-01T09:00:00', type: 'email' }),
      ]),
    })
    renderWithApp(<Timeline kind="deals" id={2} />)
    expect(await screen.findByText('Today one')).toBeInTheDocument()
    expect(screen.getByText('Today')).toBeInTheDocument()
    expect(screen.getByText('Yesterday')).toBeInTheDocument()
    expect(screen.getByText('1 Nov 2026')).toBeInTheDocument()
    expect(screen.getByText('Moved from New to Qualified')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Edit/ })).toHaveLength(3)
  })

  it('marks follow-ups: upcoming, overdue and done, and toggles done', async () => {
    const calls = fakeApi({
      'GET /deals/2/timeline': timeline([
        item({ id: 1, description: 'A', follow_up_date: '2026-12-01' }),
        item({ id: 2, description: 'B', follow_up_date: '2026-11-20', is_overdue: true }),
        item({ id: 3, description: 'C', follow_up_date: '2026-11-30', done: true }),
        item({ id: 4, description: 'D', follow_up_date: '2026-12-09' }),
      ]),
      'PATCH /activities/1': base,
    })
    renderWithApp(<Timeline kind="deals" id={2} />)
    expect(await screen.findByText(/Follow up Tomorrow/)).toBeInTheDocument()
    expect(screen.getByText(/Follow up 20 Nov 2026/)).toBeInTheDocument()
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(screen.getByText(/Follow up Today/)).toBeInTheDocument()
    const boxes = screen.getAllByRole('checkbox', { name: 'Done' })
    expect(boxes[2]).toBeChecked()
    await userEvent.click(boxes[0])
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true))
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ done: true })
  })

  it('links entries to their deal or contact on a contact or organization page', async () => {
    fakeApi({
      'GET /organizations/1/timeline': timeline([
        item({ id: 1, deal_id: 7, deal_name: 'Rollout' }),
        item({ id: 2, contact_id: 5, contact_name: 'Ana' }),
        item({ id: 3, deal_id: 8 }),
        item({ id: 4 }),
      ]),
    })
    renderWithApp(<Timeline kind="organizations" id={1} />)
    expect(await screen.findByRole('link', { name: 'Rollout' })).toHaveAttribute('href', '/deals/7')
    expect(screen.getByRole('link', { name: 'Ana' })).toHaveAttribute('href', '/contacts/5')
    expect(screen.getByRole('link', { name: 'deal' })).toHaveAttribute('href', '/deals/8')
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument()
  })

  it('falls back to a generic contact link name', async () => {
    fakeApi({
      'GET /organizations/1/timeline': timeline([item({ id: 1, contact_id: 5 })]),
    })
    renderWithApp(<Timeline kind="organizations" id={1} />)
    expect(await screen.findByRole('link', { name: 'contact' })).toHaveAttribute(
      'href',
      '/contacts/5',
    )
  })

  it('shows more pages on request', async () => {
    const calls = fakeApi({
      'GET /deals/2/timeline': (): unknown =>
        timeline([item({ id: 1, description: 'First' })], true),
    })
    renderWithApp(<Timeline kind="deals" id={2} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Show more' }))
    await waitFor(() =>
      expect(calls.filter((c) => c.path.startsWith('/deals/2/timeline'))).toHaveLength(2),
    )
    expect(calls[1].path).toContain('offset=50')
  })

  it('edits an entry in place', async () => {
    fakeApi({
      'GET /deals/2/timeline': timeline([item({ id: 1, description: 'Edit me' })]),
      'PATCH /activities/1': base,
    })
    renderWithApp(<Timeline kind="deals" id={2} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Edit note' }))
    expect(screen.getByRole('form', { name: 'Edit activity' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('form', { name: 'Edit activity' })).not.toBeInTheDocument()
    expect(screen.getByText('Edit me')).toBeInTheDocument()
  })

  it('deletes an entry after confirming', async () => {
    const calls = fakeApi({
      'GET /deals/2/timeline': timeline([item({ id: 1, description: 'Remove me' })]),
      'DELETE /activities/1': undefined,
    })
    renderWithApp(<Timeline kind="deals" id={2} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete note' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete this activity?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('cancels a delete', async () => {
    const calls = fakeApi({
      'GET /deals/2/timeline': timeline([item({ id: 1, description: 'Keep me' })]),
    })
    renderWithApp(<Timeline kind="deals" id={2} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete note' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
  })

  it('keeps the dialog open when the delete fails', async () => {
    fakeApi({
      'GET /deals/2/timeline': timeline([item({ id: 1 })]),
      'DELETE /activities/1': Response.json({ detail: 'Nope' }, { status: 500 }),
    })
    renderWithApp(<Timeline kind="deals" id={2} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete note' }))
    const confirm = await screen.findByRole('alertdialog')
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))
    await waitFor(() =>
      expect(within(confirm).getByRole('button', { name: 'Delete' })).toBeEnabled(),
    )
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })
})
