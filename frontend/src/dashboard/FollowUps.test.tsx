import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast, Toaster } from 'sonner'
import { afterEach, describe, expect, it } from 'vitest'
import { activity } from '../test-data'
import { fakeApi, renderWithApp } from '../test-utils'
import { FollowUps } from './FollowUps'

const item = activity({
  id: 7,
  type: 'call',
  description: 'Chase the quote',
  follow_up_date: '2026-11-28',
  is_overdue: true,
})

// Sonner captures the pointer on its toasts, which jsdom cannot.
Object.assign(Element.prototype, { setPointerCapture: () => {} })

// Toasts live in a global store, so one test's would show in the next.
afterEach(() => {
  toast.dismiss()
})

const show = () =>
  renderWithApp(
    <>
      <Toaster />
      <FollowUps overdue={[item]} upcoming={[]} />
    </>,
  )

describe('FollowUps', () => {
  it('lets the user undo a follow-up marked done', async () => {
    const calls = fakeApi({ 'PATCH /activities/7': activity({ done: true }) })
    show()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark "Chase the quote" done' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() =>
      expect(calls.filter((c) => c.method === 'PATCH').map((c) => c.body)).toEqual([
        { done: true },
        { done: false },
      ]),
    )
  })

  it('tells the user when saving fails and keeps the row ticked off', async () => {
    fakeApi({
      'PATCH /activities/7': Response.json({ detail: 'Server on fire' }, { status: 500 }),
    })
    show()
    const box = screen.getByRole('checkbox', { name: 'Mark "Chase the quote" done' })
    await userEvent.click(box)
    expect(await screen.findByText('Server on fire')).toBeInTheDocument()
    expect(box).not.toBeChecked()
  })

  it('reports an error when undoing fails', async () => {
    let attempts = 0
    fakeApi({
      'PATCH /activities/7': () =>
        ++attempts === 1
          ? activity({ done: true })
          : Response.json({ detail: 'Undo failed' }, { status: 500 }),
    })
    show()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark "Chase the quote" done' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('Undo failed')).toBeInTheDocument()
  })
})
