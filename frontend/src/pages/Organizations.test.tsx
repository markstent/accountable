import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { organization, page } from '../test-data'
import { fakeApi, renderWithApp } from '../test-utils'
import { Organizations } from './Organizations'

const route = (search = '') => ({ route: `/organizations${search}`, path: '/organizations' })

describe('Organizations page', () => {
  it('lists organizations with a tidy website and counts', async () => {
    fakeApi({
      'GET /organizations': page([
        organization(),
        organization({ id: 2, name: 'Acme', website: null, industry: null, contact_count: 1200 }),
      ]),
    })
    renderWithApp(<Organizations />, route())
    expect(await screen.findByRole('link', { name: 'Northwind' })).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    const site = screen.getByRole('link', { name: 'northwind.example' })
    expect(site).toHaveAttribute('href', 'https://www.northwind.example/')
    expect(screen.getByText('1,200')).toBeInTheDocument()
  })

  it('shows the empty state, and the add form from it', async () => {
    fakeApi({ 'GET /organizations': page([]) })
    renderWithApp(<Organizations />, route())
    expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Add organization' })[1])
    expect(await screen.findByRole('dialog')).toHaveTextContent('Add organization')
  })

  it('explains a search with no matches and clears it', async () => {
    fakeApi({ 'GET /organizations': page([]) })
    renderWithApp(<Organizations />, route('?q=zzz'))
    expect(await screen.findByText('No organizations match "zzz"')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear search' })[1])
    expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
  })

  it('opens the edit form from a row', async () => {
    fakeApi({ 'GET /organizations': page([organization()]) })
    renderWithApp(<Organizations />, route())
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Northwind' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByDisplayValue('Northwind')).toBeInTheDocument()
  })

  it('asks before deleting an organization', async () => {
    const calls = fakeApi({
      'GET /organizations': page([organization()]),
      'GET /organizations/1/delete-impact': { contacts: 2, deals: 1 },
      'DELETE /organizations/1': undefined,
    })
    renderWithApp(<Organizations />, route())
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Northwind' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(
      await within(dialog).findByText('Its 2 contacts and 1 deal will stay, with no organization.'),
    ).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true))
  })
})
