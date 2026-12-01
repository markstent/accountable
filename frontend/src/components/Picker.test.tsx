import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fakeApi, renderWithApp } from '../test-utils'
import { Picker, type PickerValue } from './Picker'

const orgs = [
  { id: 1, name: 'Acme' },
  { id: 2, name: 'Northwind' },
]

function Harness({ start = null }: { start?: PickerValue | null }) {
  const [value, setValue] = useState<PickerValue | null>(start)
  return (
    <>
      <Picker kind="organizations" id="org" value={value} onChange={setValue} />
      <output>{value ? value.name : 'nothing'}</output>
    </>
  )
}

const box = () => screen.getByRole('combobox')

describe('Picker', () => {
  it('lists matches, picks with the keyboard and shows the choice', async () => {
    fakeApi({ 'GET /lookups/organizations': orgs })
    renderWithApp(<Harness />)
    await userEvent.click(box())
    expect(await screen.findByRole('option', { name: 'Northwind' })).toBeInTheDocument()
    await userEvent.keyboard(
      '{ArrowDown}{ArrowDown}{ArrowUp}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}',
    )
    expect(screen.getByRole('status')).toHaveTextContent('Northwind')
    expect(box()).toHaveValue('Northwind')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('opens on ArrowDown, and the first typed match is active', async () => {
    fakeApi({ 'GET /lookups/organizations': orgs })
    renderWithApp(<Harness />)
    box().focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(await screen.findByRole('listbox', { name: 'Organizations' })).toBeInTheDocument()
    await userEvent.keyboard('Nor')
    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'Acme' })).toHaveAttribute('data-active', 'true'),
    )
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('Acme')
  })

  it('clears with None', async () => {
    fakeApi({ 'GET /lookups/organizations': orgs })
    renderWithApp(<Harness start={{ id: 1, name: 'Acme' }} />)
    expect(box()).toHaveValue('Acme')
    await userEvent.click(box())
    await userEvent.click(await screen.findByRole('option', { name: 'None' }))
    expect(screen.getByRole('status')).toHaveTextContent('nothing')
  })

  it('marks the current value as selected', async () => {
    fakeApi({ 'GET /lookups/organizations': orgs })
    renderWithApp(<Harness start={{ id: 2, name: 'Northwind' }} />)
    await userEvent.click(box())
    expect(await screen.findByRole('option', { name: 'Northwind' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('says when nothing matches', async () => {
    fakeApi({ 'GET /lookups/organizations': [] })
    renderWithApp(<Harness />)
    await userEvent.click(box())
    expect(await screen.findByText('No matches')).toBeInTheDocument()
  })

  it('closes on Escape and on Tab without choosing', async () => {
    fakeApi({ 'GET /lookups/organizations': orgs })
    renderWithApp(<Harness />)
    await userEvent.click(box())
    await screen.findByRole('listbox')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    await userEvent.click(box())
    await screen.findByRole('listbox')
    await userEvent.keyboard('{Tab}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('nothing')
  })

  it('ignores Enter while closed and ArrowUp opens', async () => {
    fakeApi({ 'GET /lookups/organizations': orgs })
    renderWithApp(<Harness />)
    box().focus()
    await userEvent.keyboard('{Enter}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    await userEvent.keyboard('{ArrowUp}')
    expect(await screen.findByRole('listbox')).toBeInTheDocument()
  })

  it('follows the mouse and picks a contact with its organization shown', async () => {
    fakeApi({
      'GET /lookups/contacts': [
        { id: 5, name: 'Ana', organization_id: 1, organization_name: 'Acme' },
      ],
    })
    renderWithApp(
      <Picker kind="contacts" id="c" value={null} onChange={() => {}} organizationId={1} />,
    )
    await userEvent.click(box())
    const option = await screen.findByRole('option', { name: /Ana/ })
    expect(option).toHaveTextContent('Acme')
    await userEvent.hover(option)
    expect(option).toHaveAttribute('data-active', 'true')
    expect(screen.getByRole('listbox', { name: 'Contacts' })).toBeInTheDocument()
  })
})
