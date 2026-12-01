import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { DataTable } from './DataTable'

const table = (filtered?: boolean) => (
  <MemoryRouter>
    <DataTable
      columns={[]}
      data={[]}
      total={0}
      isLoading={false}
      searchPlaceholder="Search"
      defaultSort="name"
      onEdit={() => {}}
      onDelete={() => {}}
      emptyState={<p>no records yet</p>}
      noResults={<p>no match</p>}
      filtered={filtered}
    />
  </MemoryRouter>
)

describe('DataTable empty states', () => {
  it('shows the empty state when nothing is filtered', () => {
    render(table())
    expect(screen.getByText('no records yet')).toBeInTheDocument()
  })

  it('shows the no-match state when a filter is on', () => {
    render(table(true))
    expect(screen.getByText('no match')).toBeInTheDocument()
    expect(screen.queryByText('No results')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next page' })).not.toBeInTheDocument()
  })
})
