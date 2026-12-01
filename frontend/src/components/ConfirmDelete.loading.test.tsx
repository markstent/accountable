import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const impact = vi.hoisted(() => {
  const value: Record<string, unknown> = {}
  return { value }
})
vi.mock('../lib/queries', () => ({
  useDeleteImpact: () => impact.value,
  useDelete: () => ({ isPending: false, mutate: () => {} }),
}))

import { ConfirmDelete } from './ConfirmDelete'

const dialog = () =>
  render(<ConfirmDelete kind="deals" id={1} name="Deal" open onOpenChange={() => {}} />)

describe('ConfirmDelete', () => {
  it('keeps Delete disabled while the impact loads', () => {
    impact.value = { isError: false, data: undefined }
    dialog()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })

  it('enables Delete once the impact has loaded', () => {
    impact.value = { isError: false, data: { activities: 0 } }
    dialog()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
  })

  it('enables Delete with a plain sentence when the impact fails', () => {
    impact.value = { isError: true, error: new Error('x'), data: undefined }
    dialog()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
    expect(screen.getByText(/Could not check/)).toBeInTheDocument()
  })
})
