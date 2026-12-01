import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Contact, Deal, Organization } from '../lib/api'
import { fakeApi, renderWithApp } from '../test-utils'
import { ContactForm } from './ContactForm'
import { DealForm } from './DealForm'
import { OrganizationForm } from './OrganizationForm'

const stamps = { created_at: '2026-01-01T00:00:00', updated_at: '2026-01-01T00:00:00' }
const organization: Organization = {
  id: 3,
  name: 'Northwind',
  website: 'northwind.example',
  industry: 'Logistics',
  notes: 'Good client',
  contact_count: 0,
  open_deal_count: 0,
  ...stamps,
}
const contact: Contact = {
  id: 5,
  name: 'Ana Lopez',
  email: 'ana@northwind.example',
  phone: '555 0100',
  job_title: 'Buyer',
  status: 'qualified',
  organization_id: 3,
  organization_name: 'Northwind',
  deal_count: 0,
  ...stamps,
}
const deal: Deal = {
  id: 9,
  name: 'Rollout',
  organization_id: 3,
  organization_name: 'Northwind',
  contact_id: 5,
  contact_name: 'Ana Lopez',
  stage: 'proposal',
  value_cents: 1_200_000,
  probability: 50,
  expected_cents: 600_000,
  close_date: '2026-12-31',
  is_late: false,
  position: 0,
  ...stamps,
}
const lookups = {
  'GET /lookups/industries': ['Logistics', 'Retail'],
  'GET /lookups/organizations': [
    { id: 3, name: 'Northwind' },
    { id: 4, name: 'Acme' },
  ],
  'GET /lookups/contacts': [
    { id: 5, name: 'Ana Lopez', organization_id: 3, organization_name: 'Northwind' },
  ],
}
const field = (name: string) => screen.getByRole('textbox', { name })

describe('OrganizationForm', () => {
  it('stays closed until opened', () => {
    fakeApi(lookups)
    renderWithApp(<OrganizationForm open={false} onOpenChange={() => {}} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('creates an organization, trimming and nulling empty fields', async () => {
    const calls = fakeApi({
      ...lookups,
      'POST /organizations': (b: object) => ({ ...organization, ...b }),
    })
    const onOpenChange = vi.fn()
    const onSaved = vi.fn()
    renderWithApp(<OrganizationForm open onOpenChange={onOpenChange} onSaved={onSaved} />)
    expect(await screen.findByRole('dialog', { name: 'Add organization' })).toBeInTheDocument()
    await userEvent.type(field('Name'), '  Acme  ')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Acme',
      website: null,
      industry: null,
      notes: null,
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('refuses a blank name and bad website, focusing the first problem', async () => {
    const calls = fakeApi(lookups)
    renderWithApp(<OrganizationForm open onOpenChange={() => {}} />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Website' }), 'nope')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByText('Enter a web address like example.com')).toBeInTheDocument()
    expect(field('Name')).toHaveFocus()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await userEvent.type(field('Name'), 'A')
    expect(screen.queryByText('Enter a name')).not.toBeInTheDocument()
    expect(screen.getByText('Enter a web address like example.com')).toBeInTheDocument()
  })

  it('edits an existing record with PATCH', async () => {
    const calls = fakeApi({ ...lookups, 'PATCH /organizations/3': organization })
    renderWithApp(<OrganizationForm open onOpenChange={() => {}} record={organization} />)
    expect(await screen.findByRole('dialog', { name: 'Edit organization' })).toBeInTheDocument()
    expect(field('Name')).toHaveValue('Northwind')
    await userEvent.type(field('Notes'), '!')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true))
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({ notes: 'Good client!' })
  })

  it('shows server field errors under the fields', async () => {
    fakeApi({
      ...lookups,
      'POST /organizations': Response.json(
        { detail: [{ loc: ['body', 'name'], msg: 'Name already used' }] },
        { status: 422 },
      ),
    })
    renderWithApp(<OrganizationForm open onOpenChange={() => {}} defaults={{ name: 'Dup' }} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Name already used')).toBeInTheDocument()
    expect(field('Name')).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps the dialog open when the server fails', async () => {
    fakeApi({
      ...lookups,
      'POST /organizations': Response.json({ detail: 'Database is down' }, { status: 500 }),
    })
    const onOpenChange = vi.fn()
    renderWithApp(<OrganizationForm open onOpenChange={onOpenChange} defaults={{ name: 'X' }} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('closes with Cancel', async () => {
    fakeApi(lookups)
    const onOpenChange = vi.fn()
    renderWithApp(<OrganizationForm open onOpenChange={onOpenChange} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('ContactForm', () => {
  it('stays closed until opened', () => {
    fakeApi(lookups)
    renderWithApp(<ContactForm open={false} onOpenChange={() => {}} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('creates a contact with a chosen organization and status', async () => {
    const calls = fakeApi({ ...lookups, 'POST /contacts': contact })
    const onSaved = vi.fn()
    renderWithApp(<ContactForm open onOpenChange={() => {}} onSaved={onSaved} />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Name' }), 'Ana')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'customer')
    await userEvent.click(screen.getByRole('combobox', { name: 'Organization' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Acme' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Ana',
      email: null,
      phone: null,
      job_title: null,
      organization_id: 4,
      status: 'customer',
    })
  })

  it('rejects a bad email', async () => {
    fakeApi(lookups)
    renderWithApp(<ContactForm open onOpenChange={() => {}} defaults={{ name: 'Ana' }} />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Email' }), 'nope')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter an email like name@example.com')).toBeInTheDocument()
  })

  it('starts from the record, falling back to a placeholder organization name', async () => {
    fakeApi({ ...lookups, 'PATCH /contacts/5': contact })
    renderWithApp(
      <ContactForm open onOpenChange={() => {}} record={{ ...contact, organization_name: null }} />,
    )
    expect(await screen.findByRole('dialog', { name: 'Edit contact' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveValue('Organization 3')
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('qualified')
  })
})

describe('DealForm', () => {
  it('stays closed until opened', () => {
    fakeApi(lookups)
    renderWithApp(<DealForm open={false} onOpenChange={() => {}} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('fills the usual probability when the stage changes, and saves', async () => {
    const calls = fakeApi({ ...lookups, 'POST /deals': deal })
    const onSaved = vi.fn()
    renderWithApp(<DealForm open onOpenChange={() => {}} onSaved={onSaved} />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Name' }), 'Rollout')
    expect(screen.getByRole('spinbutton', { name: 'Probability' })).toHaveValue(10)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Stage' }), 'proposal')
    expect(screen.getByRole('spinbutton', { name: 'Probability' })).toHaveValue(50)
    await userEvent.type(screen.getByRole('textbox', { name: 'Value' }), '12000')
    await userEvent.type(screen.getByLabelText('Close date'), '2026-12-31')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Rollout',
      organization_id: null,
      contact_id: null,
      stage: 'proposal',
      value_cents: 1_200_000,
      probability: 50,
      close_date: '2026-12-31',
    })
  })

  it('saves an empty value as zero and no close date', async () => {
    const calls = fakeApi({ ...lookups, 'POST /deals': deal })
    renderWithApp(<DealForm open onOpenChange={() => {}} defaults={{ name: 'Quick' }} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      value_cents: 0,
      close_date: null,
    })
  })

  it('rejects an out-of-range probability', async () => {
    fakeApi(lookups)
    renderWithApp(<DealForm open onOpenChange={() => {}} defaults={{ name: 'Quick' }} />)
    const probability = await screen.findByRole('spinbutton', { name: 'Probability' })
    await userEvent.clear(probability)
    await userEvent.type(probability, '150')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter a number from 0 to 100')).toBeInTheDocument()
  })

  it('edits a record, showing its organization and contact', async () => {
    const calls = fakeApi({ ...lookups, 'PATCH /deals/9': deal })
    renderWithApp(<DealForm open onOpenChange={() => {}} record={deal} />)
    expect(await screen.findByRole('dialog', { name: 'Edit deal' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveValue('Northwind')
    expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveValue('Ana Lopez')
    expect(screen.getByRole('textbox', { name: 'Value' })).toHaveValue('12000')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true))
  })

  it('names pickers by id when defaults carry no names', async () => {
    fakeApi(lookups)
    renderWithApp(
      <DealForm open onOpenChange={() => {}} defaults={{ organization_id: 8, contact_id: 2 }} />,
    )
    expect(await screen.findByRole('combobox', { name: 'Organization' })).toHaveValue(
      'Organization 8',
    )
    expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveValue('Contact 2')
  })
})
