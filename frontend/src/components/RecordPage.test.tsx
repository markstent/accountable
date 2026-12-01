import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Handshake } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import type { Deal } from '../lib/api'
import { fakeApi, renderWithApp } from '../test-utils'
import { RecordPage } from './RecordPage'

const deal = { id: 9, name: 'Rollout' } as Deal

function Form({
  open,
  record,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  record?: Deal
}) {
  return open ? <p>editing {record?.name}</p> : null
}

const page = (factsIn?: 'left') => (
  <RecordPage
    kind="deals"
    singular="Deal"
    plural="Deals"
    icon={Handshake}
    form={Form}
    factsIn={factsIn}
    facts={(d) => <p>facts of {d.name}</p>}
    left={(d) => <p>linked to {d.name}</p>}
    right={() => <p>timeline</p>}
  />
)
const open = (factsIn?: 'left') =>
  renderWithApp(page(factsIn), { route: '/deals/9', path: '/deals/:id' })

describe('RecordPage', () => {
  it('shows the record with its facts, columns and a back link', async () => {
    fakeApi({ 'GET /deals/9': deal })
    open()
    expect(await screen.findByRole('heading', { level: 1, name: 'Rollout' })).toBeInTheDocument()
    expect(screen.getByText('facts of Rollout')).toBeInTheDocument()
    expect(screen.getByText('linked to Rollout')).toBeInTheDocument()
    expect(screen.getByText('timeline')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Deals' })).toHaveAttribute('href', '/deals')
  })

  it('can put the facts in the left column', async () => {
    fakeApi({ 'GET /deals/9': deal })
    open('left')
    expect(await screen.findByText('facts of Rollout')).toBeInTheDocument()
  })

  it('opens the edit form', async () => {
    fakeApi({ 'GET /deals/9': deal })
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(screen.getByText('editing Rollout')).toBeInTheDocument()
  })

  it('explains a missing record', async () => {
    fakeApi({ 'GET /deals/9': Response.json({ detail: 'x' }, { status: 404 }) })
    open()
    expect(await screen.findByRole('heading', { name: 'Deal not found' })).toBeInTheDocument()
    expect(screen.getByText("This deal doesn't exist or was deleted")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Deals' })).toBeInTheDocument()
  })

  it('shows the error when the record cannot be loaded', async () => {
    fakeApi({ 'GET /deals/9': Response.json({ detail: 'Database is down' }, { status: 500 }) })
    open()
    expect(
      await screen.findByRole('heading', { name: "Couldn't load this page" }),
    ).toBeInTheDocument()
    expect(screen.getByText('Database is down')).toBeInTheDocument()
  })

  it('deletes the record and leaves for the list', async () => {
    fakeApi({
      'GET /deals/9': deal,
      'GET /deals/9/delete-impact': { activities: 0 },
      'DELETE /deals/9': undefined,
    })
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    const confirm = await screen.findByRole('alertdialog')
    await waitFor(() =>
      expect(within(confirm).getByRole('button', { name: 'Delete' })).toBeEnabled(),
    )
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.getByText('elsewhere')).toBeInTheDocument())
  })
})
