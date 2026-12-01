import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { contact, deal, organization, page } from '../test-data'
import { fakeApi, renderWithApp } from '../test-utils'
import { Deals } from './Deals'

const route = (search = '') => ({ route: `/deals${search}`, path: '/deals' })

describe('Deals page', () => {
  it('lists deals with their organization, stage, value and late flag', async () => {
    fakeApi({
      'GET /deals': page([
        deal({ name: 'Fleet renewal' }),
        deal({ id: 2, name: 'Depot', close_date: '2026-11-01', is_late: true }),
        deal({
          id: 3,
          name: 'Loose end',
          organization_id: null,
          organization_name: null,
          contact_id: null,
          contact_name: null,
          close_date: null,
        }),
      ]),
    })
    renderWithApp(<Deals />, route())
    expect(await screen.findByRole('link', { name: 'Fleet renewal' })).toHaveAttribute(
      'href',
      '/deals/1',
    )
    expect(screen.getAllByRole('link', { name: 'Northwind' })[0]).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(screen.getAllByText('$48,500')[0]).toBeInTheDocument()
    expect(screen.getByText('1 Nov 2026')).toBeInTheDocument()
    expect(screen.getByText('No organization')).toBeInTheDocument()
    expect(screen.getByText('No contact')).toBeInTheDocument()
    expect(screen.getByText('1-3 of 3')).toBeInTheDocument()
  })

  it('shows the empty state and opens the add form from it', async () => {
    fakeApi({
      'GET /deals': page([]),
      'GET /lookups/organizations': [],
      'GET /lookups/contacts': [],
    })
    renderWithApp(<Deals />, route())
    expect(await screen.findByText('No deals yet')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Add deal' })[1])
    expect(await screen.findByRole('dialog')).toHaveTextContent('Add deal')
  })

  it('filters by stage through the address and clears the filter', async () => {
    const calls = fakeApi({ 'GET /deals': page([]) })
    renderWithApp(<Deals />, route('?stage=won'))
    expect(await screen.findByText('No deals match this filter')).toBeInTheDocument()
    expect(calls.some((c) => c.path.includes('stage=won'))).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByText('No deals yet')).toBeInTheDocument()
  })

  it('picks a stage from the segmented control', async () => {
    const calls = fakeApi({ 'GET /deals': page([deal()]) })
    renderWithApp(<Deals />, route())
    await screen.findByRole('link', { name: 'Fleet renewal' })
    await userEvent.click(screen.getByRole('button', { name: 'Won' }))
    await waitFor(() => expect(calls.some((c) => c.path.includes('stage=won'))).toBe(true))
    await userEvent.click(screen.getByRole('button', { name: 'All' }))
    await waitFor(() => expect(calls.at(-1)?.path).not.toContain('stage='))
  })

  it('reports a search with no matches and clears it', async () => {
    fakeApi({ 'GET /deals': page([]) })
    renderWithApp(<Deals />, route('?q=zzz'))
    expect(await screen.findByText('No deals match "zzz"')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear search' })[1])
    expect(await screen.findByText('No deals yet')).toBeInTheDocument()
  })

  it('edits a deal from its row', async () => {
    fakeApi({
      'GET /deals': page([deal()]),
      'GET /lookups/organizations': [organization()],
      'GET /lookups/contacts': [contact()],
    })
    renderWithApp(<Deals />, route())
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Fleet renewal' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Edit deal')).toBeInTheDocument()
    expect(within(dialog).getByDisplayValue('Fleet renewal')).toBeInTheDocument()
  })

  it('confirms before deleting a deal, then removes it', async () => {
    const calls = fakeApi({
      'GET /deals': page([deal()]),
      'GET /deals/1/delete-impact': { activities: 2 },
      'DELETE /deals/1': undefined,
    })
    renderWithApp(<Deals />, route())
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Fleet renewal' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(await within(dialog).findByText(/2 activities will be deleted/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })
})
