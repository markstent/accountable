import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { activity, contact, contactPage, deal, organization, page, timeline } from '../test-data'
import { fakeApi, renderWithApp } from '../test-utils'
import { ContactPage } from './ContactPage'
import { DealPage } from './DealPage'
import { OrganizationPage } from './OrganizationPage'

const at = (kind: string, id = 1) => ({ route: `/${kind}/${id}`, path: `/${kind}/:id` })

describe('Deal page', () => {
  const routes = (d = deal()) => ({
    'GET /deals/1': d,
    'GET /deals/1/timeline': timeline([
      activity({ id: 5, type: 'call', description: 'Called back', deal_id: 1 }),
    ]),
  })

  it('shows the deal facts and its timeline', async () => {
    fakeApi(routes())
    renderWithApp(<DealPage />, at('deals'))
    expect(await screen.findByRole('heading', { name: 'Fleet renewal' })).toBeInTheDocument()
    expect(screen.getByText('$48,500')).toBeInTheDocument()
    expect(screen.getByText('$24,250')).toBeInTheDocument()
    expect(screen.getByText('20 Dec 2026')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Northwind' })).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(await screen.findByText('Called back')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Deals' })).toHaveAttribute('href', '/deals')
  })

  it('flags a late deal and copes with no links or date', async () => {
    fakeApi(
      routes(
        deal({
          is_late: true,
          organization_id: null,
          organization_name: null,
          contact_id: null,
          contact_name: null,
        }),
      ),
    )
    renderWithApp(<DealPage />, at('deals'))
    expect(await screen.findByText('No organization')).toBeInTheDocument()
    expect(screen.getByText('No contact')).toBeInTheDocument()
    expect(screen.getByText('Late')).toBeInTheDocument()
  })

  it('opens the edit form', async () => {
    fakeApi({ ...routes(), 'GET /lookups/organizations': [], 'GET /lookups/contacts': [] })
    renderWithApp(<DealPage />, at('deals'))
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Edit deal')
  })

  it('deletes the deal and leaves for the list', async () => {
    const calls = fakeApi({
      ...routes(),
      'GET /deals/1/delete-impact': { activities: 0 },
      'DELETE /deals/1': undefined,
    })
    renderWithApp(<DealPage />, at('deals'))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true))
    expect(await screen.findByText('elsewhere')).toBeInTheDocument()
  })

  it('says so when the deal does not exist', async () => {
    fakeApi({ 'GET /deals/1': new Response('{"detail":"nope"}', { status: 404 }) })
    renderWithApp(<DealPage />, at('deals'))
    expect(await screen.findByText("This deal doesn't exist or was deleted")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Deals' })).toHaveAttribute('href', '/deals')
  })

  it('shows the server message for any other failure', async () => {
    fakeApi({ 'GET /deals/1': Response.json({ detail: 'Database is down' }, { status: 500 }) })
    renderWithApp(<DealPage />, at('deals'))
    expect(await screen.findByText("Couldn't load this page")).toBeInTheDocument()
    expect(screen.getByText('Database is down')).toBeInTheDocument()
  })

  it('shows a placeholder while loading', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    )
    const { container } = renderWithApp(<DealPage />, at('deals'))
    expect(container.querySelector('.skel')).not.toBeNull()
  })
})

describe('Contact page', () => {
  const routes = (c = contact()) => ({
    'GET /contacts/1': c,
    'GET /contacts/1/timeline': timeline([]),
    'GET /deals': page([deal()]),
  })

  it('shows the facts, its deals and an empty timeline', async () => {
    const calls = fakeApi(routes())
    renderWithApp(<ContactPage />, at('contacts'))
    expect(await screen.findByRole('heading', { name: 'Ada Lovelace' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ada@northwind.example' })).toBeInTheDocument()
    expect(screen.getByText('555 0100')).toBeInTheDocument()
    expect(screen.getByText('Buyer')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Fleet renewal' })).toBeInTheDocument()
    expect(await screen.findByText('Nothing logged yet')).toBeInTheDocument()
    expect(calls.some((c) => c.path.includes('contact_id=1'))).toBe(true)
  })

  it('shows dashes for missing details and adds a deal pre-filled with the contact', async () => {
    fakeApi({
      ...routes(contact({ email: null, phone: null, job_title: null })),
      'GET /lookups/organizations': [],
      'GET /lookups/contacts': [],
    })
    renderWithApp(<ContactPage />, at('contacts'))
    await screen.findByRole('heading', { name: 'Ada Lovelace' })
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(3)
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Add deal')
    expect(within(dialog).getByRole('combobox', { name: 'Main contact' })).toHaveValue(
      'Ada Lovelace',
    )
  })

  it('lists linked deals as empty when there are none', async () => {
    fakeApi({ ...routes(), 'GET /deals': page([]) })
    renderWithApp(<ContactPage />, at('contacts'))
    expect(await screen.findByText('No deals yet')).toBeInTheDocument()
  })

  it('logs a note on the contact', async () => {
    const calls = fakeApi({
      ...routes(),
      'POST /contacts/1/activities': (body: object) => ({ ...activity(), ...body }),
    })
    renderWithApp(<ContactPage />, at('contacts'))
    await screen.findByRole('heading', { name: 'Ada Lovelace' })
    await userEvent.type(screen.getByRole('textbox', { name: 'Description' }), 'Hello')
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      type: 'note',
      description: 'Hello',
    })
  })
})

describe('Organization page', () => {
  const routes = (o = organization()) => ({
    'GET /organizations/1': o,
    'GET /organizations/1/timeline': timeline([
      activity({ id: 9, description: 'Met at the depot', deal_id: 4, deal_name: 'Depot' }),
      activity({ id: 10, description: 'Rang them', contact_id: 2, contact_name: 'Grace Hopper' }),
    ]),
    'GET /contacts': contactPage([contact()]),
    'GET /deals': page([deal()]),
    'GET /lookups/organizations': [],
    'GET /lookups/contacts': [],
  })

  it('shows facts, linked contacts and deals, and a read-only timeline', async () => {
    fakeApi(routes(organization({ notes: 'Pays late' })))
    renderWithApp(<OrganizationPage />, at('organizations'))
    expect(await screen.findByRole('heading', { name: 'Northwind' })).toBeInTheDocument()
    expect(screen.getByText('Logistics')).toBeInTheDocument()
    expect(screen.getByText('Pays late')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute(
      'href',
      '/contacts/1',
    )
    expect(await screen.findByRole('link', { name: 'Fleet renewal' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Depot' })).toHaveAttribute('href', '/deals/4')
    expect(screen.getByRole('link', { name: 'Grace Hopper' })).toHaveAttribute(
      'href',
      '/contacts/2',
    )
    expect(screen.queryByRole('button', { name: /^Edit (note|call)/ })).not.toBeInTheDocument()
  })

  it('shows empty linked panels', async () => {
    fakeApi({
      ...routes(organization({ website: null, industry: null })),
      'GET /contacts': contactPage([]),
      'GET /deals': page([]),
    })
    renderWithApp(<OrganizationPage />, at('organizations'))
    expect(await screen.findByText('No contacts yet')).toBeInTheDocument()
    expect(screen.getByText('No deals yet')).toBeInTheDocument()
  })

  it('adds a contact and a deal for this organization', async () => {
    fakeApi(routes())
    renderWithApp(<OrganizationPage />, at('organizations'))
    await screen.findByRole('heading', { name: 'Northwind' })
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Add contact')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Add deal')
  })
})
