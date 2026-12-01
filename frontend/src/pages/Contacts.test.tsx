import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { contact, contactPage, organization } from '../test-data'
import { fakeApi, renderWithApp } from '../test-utils'
import { Contacts } from './Contacts'

const route = (search = '') => ({ route: `/contacts${search}`, path: '/contacts' })

describe('Contacts page', () => {
  it('lists contacts with email, phone, status and filter counts', async () => {
    fakeApi({
      'GET /contacts': contactPage([
        contact(),
        contact({
          id: 2,
          name: 'Grace Hopper',
          email: null,
          phone: null,
          organization_id: null,
          organization_name: null,
        }),
      ]),
    })
    renderWithApp(<Contacts />, route())
    expect(await screen.findByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute(
      'href',
      '/contacts/1',
    )
    expect(screen.getByRole('link', { name: 'ada@northwind.example' })).toHaveAttribute(
      'href',
      'mailto:ada@northwind.example',
    )
    expect(screen.getByText('555 0100')).toBeInTheDocument()
    expect(screen.getByText('No organization')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^All\s*2$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('filters by status from the segmented control', async () => {
    const calls = fakeApi({ 'GET /contacts': contactPage([contact()]) })
    renderWithApp(<Contacts />, route())
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    await userEvent.click(screen.getByRole('button', { name: /^Customer/ }))
    await waitFor(() => expect(calls.some((c) => c.path.includes('status=customer'))).toBe(true))
    await userEvent.click(screen.getByRole('button', { name: /^All/ }))
    await waitFor(() => expect(calls.at(-1)?.path).not.toContain('status='))
  })

  it('shows the empty state, and the add form from it', async () => {
    fakeApi({
      'GET /contacts': contactPage([]),
      'GET /lookups/organizations': [organization()],
    })
    renderWithApp(<Contacts />, route())
    expect(await screen.findByText('No contacts yet')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Add contact' })[1])
    expect(await screen.findByRole('dialog')).toHaveTextContent('Add contact')
  })

  it('explains a filter with no matches and clears it', async () => {
    fakeApi({ 'GET /contacts': contactPage([]) })
    renderWithApp(<Contacts />, route('?status=lead'))
    expect(await screen.findByText('No contacts match this filter')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByText('No contacts yet')).toBeInTheDocument()
  })

  it('explains a search with no matches', async () => {
    fakeApi({ 'GET /contacts': contactPage([]) })
    renderWithApp(<Contacts />, route('?q=zzz'))
    expect(await screen.findByText('No contacts match "zzz"')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Clear search' })).toHaveLength(2)
  })

  it('opens the edit form from a row', async () => {
    fakeApi({
      'GET /contacts': contactPage([contact()]),
      'GET /lookups/organizations': [organization()],
    })
    renderWithApp(<Contacts />, route())
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Ada Lovelace' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByDisplayValue('Ada Lovelace')).toBeInTheDocument()
  })

  it('asks before deleting a contact', async () => {
    const calls = fakeApi({
      'GET /contacts': contactPage([contact()]),
      'GET /contacts/1/delete-impact': { deals: 1, activities: 0 },
      'DELETE /contacts/1': undefined,
    })
    renderWithApp(<Contacts />, route())
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Ada Lovelace' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(await within(dialog).findByText(/1 deal will stay/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true))
  })
})
