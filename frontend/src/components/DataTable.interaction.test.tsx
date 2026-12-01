import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DataTable, PAGE_SIZE, type Col } from './DataTable'

type Row = { id: number; name: string; size: number }
const columns: Col<Row>[] = [
  { id: 'name', header: 'Name', cell: (r) => r.name, sortable: true },
  {
    id: 'size',
    header: 'Size',
    cell: (r) => r.size,
    sortable: true,
    align: 'right',
    hideBelow: 'md',
  },
  { id: 'note', header: 'Note', cell: () => 'n' },
]
const rows: Row[] = [
  { id: 1, name: 'Acme', size: 10 },
  { id: 2, name: 'Zed', size: 20 },
]

function Address() {
  const { search } = useLocation()
  return <output>{search}</output>
}

function renderTable(
  props: { data?: Row[]; total?: number; isLoading?: boolean; route?: string } = {},
) {
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  render(
    <MemoryRouter initialEntries={[props.route ?? '/']}>
      <DataTable
        columns={columns}
        data={props.data ?? rows}
        total={props.total ?? rows.length}
        isLoading={props.isLoading ?? false}
        searchPlaceholder="Search things"
        defaultSort="name"
        onEdit={onEdit}
        onDelete={onDelete}
        emptyState={<p>no records yet</p>}
        noResults={<p>no match</p>}
        toolbar={<span>toolbar</span>}
      />
      <Address />
    </MemoryRouter>,
  )
  return { onEdit, onDelete }
}

describe('DataTable', () => {
  it('shows rows with edit and delete actions', async () => {
    const { onEdit, onDelete } = renderTable()
    expect(screen.getByText('toolbar')).toBeInTheDocument()
    expect(screen.getByText('Zed')).toBeInTheDocument()
    expect(screen.getByText('1-2 of 2')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Edit Zed' }))
    expect(onEdit).toHaveBeenCalledWith(rows[1])
    await userEvent.click(screen.getByRole('button', { name: 'Delete Acme' }))
    expect(onDelete).toHaveBeenCalledWith(rows[0])
  })

  it('sorts by clicking a header and flips the direction', async () => {
    renderTable()
    const nameHeader = screen.getByRole('columnheader', { name: 'Name' })
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(screen.getByRole('columnheader', { name: 'Size' })).toHaveAttribute('aria-sort', 'none')
    expect(screen.getByRole('columnheader', { name: 'Note' })).not.toHaveAttribute('aria-sort')

    await userEvent.click(within(nameHeader).getByRole('button'))
    expect(screen.getByRole('status')).toHaveTextContent('dir=desc')
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
      'aria-sort',
      'descending',
    )

    await userEvent.click(
      within(screen.getByRole('columnheader', { name: 'Size' })).getByRole('button'),
    )
    expect(screen.getByRole('status')).toHaveTextContent('sort=size')
  })

  it('shows loading placeholders without a range', () => {
    renderTable({ isLoading: true, data: [] })
    expect(screen.queryByText('Acme')).not.toBeInTheDocument()
    expect(screen.queryByText(/of/)).not.toBeInTheDocument()
  })

  it('pages with the arrows and keeps the page in the address', async () => {
    renderTable({ total: PAGE_SIZE * 2 + 1 })
    const previous = screen.getByRole('button', { name: 'Previous page' })
    const next = screen.getByRole('button', { name: 'Next page' })
    expect(previous).toBeDisabled()
    await userEvent.click(next)
    expect(screen.getByRole('status')).toHaveTextContent('page=2')
    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }))
    expect(screen.getByRole('status')).not.toHaveTextContent('page')
  })

  it('steps back when the page is past the last one', () => {
    renderTable({ route: '/?page=9', total: 3 })
    expect(screen.getByRole('status')).not.toHaveTextContent('page=9')
  })

  it('starts from the address and clears the search', async () => {
    renderTable({ route: '/?q=ac' })
    const search = screen.getByRole('searchbox', { name: 'Search' })
    expect(search).toHaveValue('ac')
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(search).toHaveValue('')
  })
})

describe('DataTable search', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => vi.useRealTimers())

  it('updates the address 250 ms after typing stops', async () => {
    renderTable()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'zed')
    expect(screen.getByRole('status')).toHaveTextContent('')
    await act(() => vi.advanceTimersByTimeAsync(300))
    expect(screen.getByRole('status')).toHaveTextContent('q=zed')
  })

  it('shows the no-match state for an empty search result', () => {
    renderTable({ route: '/?q=nothing', data: [], total: 0 })
    expect(screen.getByText('no match')).toBeInTheDocument()
  })
})
