import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { fakeApi, renderWithApp } from '../test-utils'
import { ConfirmDelete } from './ConfirmDelete'

const dialog = (onOpenChange = vi.fn(), onDeleted = vi.fn()) => {
  renderWithApp(
    <ConfirmDelete
      kind="contacts"
      id={5}
      name="Ana"
      open
      onOpenChange={onOpenChange}
      onDeleted={onDeleted}
    />,
  )
  return { onOpenChange, onDeleted }
}

describe('ConfirmDelete flow', () => {
  it('stays unmounted while closed', () => {
    fakeApi({})
    renderWithApp(
      <ConfirmDelete kind="deals" id={1} name="D" open={false} onOpenChange={() => {}} />,
    )
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('explains the impact, then deletes and reports it', async () => {
    const calls = fakeApi({
      'GET /contacts/5/delete-impact': { deals: 1, activities: 2 },
      'DELETE /contacts/5': undefined,
    })
    const { onOpenChange, onDeleted } = dialog()
    expect(await screen.findByRole('alertdialog', { name: 'Delete Ana?' })).toBeInTheDocument()
    expect(await screen.findByText(/Its 2 activities will be deleted/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/contacts/5')).toBe(true)
  })

  it('keeps the dialog open when the delete fails', async () => {
    fakeApi({
      'GET /contacts/5/delete-impact': { deals: 0, activities: 0 },
      'DELETE /contacts/5': Response.json({ detail: 'Nope' }, { status: 500 }),
    })
    const { onDeleted } = dialog()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled())
    expect(onDeleted).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('cancels', async () => {
    fakeApi({ 'GET /contacts/5/delete-impact': { deals: 0, activities: 0 } })
    const { onOpenChange } = dialog()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
