import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Activity } from '../lib/api'
import { fakeApi, renderWithApp } from '../test-utils'
import { LogActivityForm } from './LogActivityForm'

const activity: Activity = {
  id: 11,
  type: 'call',
  description: 'Rang her',
  occurred_at: '2026-11-20T09:30:00',
  follow_up_date: '2026-11-25',
  done: false,
  from_stage: null,
  to_stage: null,
  contact_id: 5,
  contact_name: 'Ana',
  deal_id: null,
  deal_name: null,
  is_overdue: false,
}

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 30, 14, 5) }))
afterEach(() => vi.useRealTimers())

describe('LogActivityForm', () => {
  it('logs a note stamped with the current time, then resets', async () => {
    const calls = fakeApi({ 'POST /contacts/5/activities': activity })
    const onDone = vi.fn()
    renderWithApp(<LogActivityForm parentKind="contacts" parentId={5} onDone={onDone} />)
    const form = screen.getByRole('form', { name: 'Log activity' })
    expect(form).toBeInTheDocument()
    expect(screen.getByLabelText('When')).toHaveValue('2026-11-30T14:05')
    await userEvent.click(screen.getByRole('button', { name: 'Email' }))
    await userEvent.type(screen.getByLabelText('Description'), '  Sent the quote ')
    await userEvent.type(screen.getByLabelText('Follow-up date'), '2026-12-05')
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      type: 'email',
      description: 'Sent the quote',
      occurred_at: '2026-11-30T14:05',
      follow_up_date: '2026-12-05',
    })
    expect(screen.getByLabelText('Description')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Note' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('asks for a description and clears the message when typing', async () => {
    const calls = fakeApi({})
    renderWithApp(<LogActivityForm parentKind="deals" parentId={2} />)
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(screen.getByText('Enter a description')).toBeInTheDocument()
    expect(calls).toHaveLength(0)
    await userEvent.type(screen.getByLabelText('Description'), 'x')
    expect(screen.queryByText('Enter a description')).not.toBeInTheDocument()
  })

  it('shows server field errors', async () => {
    fakeApi({
      'POST /deals/2/activities': Response.json(
        { detail: [{ loc: ['body', 'follow_up_date'], msg: 'Not in the past' }] },
        { status: 422 },
      ),
    })
    renderWithApp(<LogActivityForm parentKind="deals" parentId={2} />)
    await userEvent.type(screen.getByLabelText('Description'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByText('Not in the past')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Follow-up date'), '2026-12-05')
    expect(screen.queryByText('Not in the past')).not.toBeInTheDocument()
  })

  it('keeps what was typed when the server fails', async () => {
    fakeApi({ 'POST /deals/2/activities': Response.json({ detail: 'Boom' }, { status: 500 }) })
    renderWithApp(<LogActivityForm parentKind="deals" parentId={2} />)
    await userEvent.type(screen.getByLabelText('Description'), 'keep me')
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Log activity' })).toBeEnabled())
    expect(screen.getByLabelText('Description')).toHaveValue('keep me')
  })

  it('edits an activity in place and can cancel', async () => {
    const calls = fakeApi({ 'PATCH /activities/11': activity })
    const onDone = vi.fn()
    renderWithApp(
      <LogActivityForm parentKind="contacts" parentId={5} activity={activity} onDone={onDone} />,
    )
    expect(screen.getByRole('form', { name: 'Edit activity' })).toBeInTheDocument()
    expect(screen.getByLabelText('When')).toHaveValue('2026-11-20T09:30')
    expect(screen.getByLabelText('Description')).toHaveValue('Rang her')
    expect(screen.getByRole('button', { name: 'Call' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.type(screen.getByLabelText('Description'), '!')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({
      description: 'Rang her!',
      follow_up_date: '2026-11-25',
    })
    expect(screen.getByLabelText('Description')).toHaveValue('Rang her!')

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onDone).toHaveBeenCalledTimes(2)
  })

  it('sends no follow-up when the date is empty', async () => {
    const calls = fakeApi({ 'PATCH /activities/11': activity })
    renderWithApp(
      <LogActivityForm
        parentKind="contacts"
        parentId={5}
        activity={{ ...activity, follow_up_date: null }}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true))
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({ follow_up_date: null })
  })
})
