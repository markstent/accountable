import {
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type SortingState,
} from '@tanstack/react-table'
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { range } from '../lib/format'

export const PAGE_SIZE = 50

export type Col<T> = {
  /** Also the `sort` value sent to the API. */
  id: string
  header: string
  cell: (row: T) => ReactNode
  sortable?: boolean
  /** Hide this column below a window width: sm 640, md 768, lg 1024. */
  hideBelow?: 'sm' | 'md' | 'lg'
  /** Numbers read better flush right. */
  align?: 'right'
}

type TableParams = { q: string; sort: string; dir: 'asc' | 'desc'; page: number }

/** Search, sort and page live in the address, so refresh and Back keep them. */
export function useTableParams(defaultSort: string) {
  const [sp, setSp] = useSearchParams()
  const current: TableParams = {
    q: sp.get('q') ?? '',
    sort: sp.get('sort') ?? defaultSort,
    dir: sp.get('dir') === 'desc' ? 'desc' : 'asc',
    page: Math.max(1, parseInt(sp.get('page') ?? '', 10) || 1),
  }
  const set = (patch: Partial<TableParams>, replace = false) => {
    const next = new URLSearchParams(sp)
    const m = { ...current, ...patch }
    const put = (key: string, value: string | number, isDefault: boolean) =>
      isDefault ? next.delete(key) : next.set(key, String(value))
    put('q', m.q, m.q === '')
    put('sort', m.sort, m.sort === defaultSort)
    put('dir', m.dir, m.dir === 'asc')
    put('page', m.page, m.page === 1)
    setSp(next, { replace })
  }
  return { ...current, params: current, set }
}

const features = tableFeatures({ rowSortingFeature })
const NO_ROWS: never[] = []

export function DataTable<T extends { id: number; name: string }>({
  columns,
  data,
  total,
  isLoading,
  searchPlaceholder,
  defaultSort,
  onEdit,
  onDelete,
  emptyState,
  noResults,
  toolbar,
  filtered,
}: {
  columns: Col<T>[]
  data: T[] | undefined
  total: number
  isLoading: boolean
  searchPlaceholder: string
  defaultSort: string
  onEdit: (row: T) => void
  onDelete: (row: T) => void
  emptyState: ReactNode
  noResults: ReactNode
  toolbar?: ReactNode
  /** A filter besides search is on, so an empty result means "no match", not "no records". */
  filtered?: boolean
}) {
  const t = useTableParams(defaultSort)
  const setRef = useRef(t.set)
  useEffect(() => {
    setRef.current = t.set
  })

  // The search box keeps its own text and updates the address 250 ms after typing stops.
  const [text, setText] = useState(t.q)
  const sent = useRef(t.q)
  useEffect(() => {
    if (t.q !== sent.current) {
      sent.current = t.q
      setText(t.q)
    }
  }, [t.q])
  useEffect(() => {
    if (text === sent.current) return
    const timer = setTimeout(() => {
      sent.current = text
      setRef.current({ q: text, page: 1 }, true)
    }, 250)
    return () => clearTimeout(timer)
  }, [text])

  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
  useEffect(() => {
    // After deleting the last row of the last page, step back.
    if (!isLoading && total > 0 && t.page > lastPage) setRef.current({ page: lastPage }, true)
  }, [isLoading, total, t.page, lastPage])

  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns])
  const defs = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>()
    return columns.map((c) =>
      helper.accessor((row) => row as unknown, {
        id: c.id,
        header: c.header,
        cell: (ctx) => c.cell(ctx.row.original),
        enableSorting: !!c.sortable,
        sortDescFirst: false,
      }),
    )
  }, [columns])

  const sorting: SortingState = [{ id: t.sort, desc: t.dir === 'desc' }]
  const table = useTable({
    features,
    columns: defs,
    data: data ?? NO_ROWS,
    state: { sorting },
    onSortingChange: (updater) => {
      const next = (typeof updater === 'function' ? updater(sorting) : updater)[0]
      if (next) setRef.current({ sort: next.id, dir: next.desc ? 'desc' : 'asc', page: 1 })
    },
    manualSorting: true,
    enableSortingRemoval: false,
    enableMultiSort: false,
    getRowId: (row) => String(row.id),
  })

  const hide = (id: string) => {
    const c = byId.get(id)
    return (
      [c?.hideBelow && `hide-${c.hideBelow}`, c?.align === 'right' && 'r']
        .filter(Boolean)
        .join(' ') || undefined
    )
  }
  const empty = !isLoading && total === 0
  const first = Math.max(1, t.page)

  return (
    <div className="panel table-panel">
      <div className="tbl-bar">
        <div className="search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            className="inp"
            aria-label="Search"
            placeholder={searchPlaceholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {text && (
            <button
              type="button"
              className="icon-btn clear"
              aria-label="Clear search"
              onClick={() => setText('')}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
        {toolbar}
      </div>

      {empty ? (
        t.q || filtered ? (
          noResults
        ) : (
          emptyState
        )
      ) : (
        <div className="tbl-scroll">
          <table className="tbl">
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const col = header.column
                    const sorted = col.getIsSorted()
                    return (
                      <th
                        key={header.id}
                        className={hide(col.id)}
                        scope="col"
                        aria-sort={
                          col.getCanSort()
                            ? sorted === 'asc'
                              ? 'ascending'
                              : sorted === 'desc'
                                ? 'descending'
                                : 'none'
                            : undefined
                        }
                      >
                        {col.getCanSort() ? (
                          <button
                            type="button"
                            className="th-btn"
                            onClick={col.getToggleSortingHandler()}
                          >
                            <table.FlexRender header={header} />
                            {sorted === 'asc' && <ArrowUp size={13} aria-hidden="true" />}
                            {sorted === 'desc' && <ArrowDown size={13} aria-hidden="true" />}
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </th>
                    )
                  })}
                  <th scope="col" className="actions-col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 8 }, (_, i) => (
                    <tr key={i} aria-hidden="true">
                      <td colSpan={columns.length + 1}>
                        <span className="skel" />
                      </td>
                    </tr>
                  ))
                : table.getRowModel().rows.map((row) => (
                    <tr key={row.id}>
                      {row.getAllCells().map((cell) => (
                        <td key={cell.id} className={hide(cell.column.id)}>
                          <table.FlexRender cell={cell} />
                        </td>
                      ))}
                      <td className="actions-col">
                        <span className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Edit ${row.original.name}`}
                            onClick={() => onEdit(row.original)}
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Delete ${row.original.name}`}
                            onClick={() => onDelete(row.original)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {!empty && (
        <div className="tbl-foot">
          <span className="num muted" aria-live="polite">
            {isLoading ? '' : range(t.page, PAGE_SIZE, total)}
          </span>
          <div className="pager">
            <button
              type="button"
              className="icon-btn"
              aria-label="Previous page"
              disabled={first <= 1}
              onClick={() => t.set({ page: first - 1 })}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Next page"
              disabled={first >= lastPage}
              onClick={() => t.set({ page: first + 1 })}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
