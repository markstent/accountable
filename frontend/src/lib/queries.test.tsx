import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { fakeApi } from '../test-utils'
import {
  useCreate,
  useDashboard,
  useDelete,
  useDeleteActivity,
  useDeleteImpact,
  useList,
  useLogActivity,
  useLookup,
  useMoveDeal,
  usePipeline,
  useRecord,
  useTimeline,
  useUpdate,
  useUpdateActivity,
} from './queries'

afterEach(() => vi.unstubAllGlobals())

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, wrapper }
}

describe('read hooks', () => {
  it('useList sends the params as a query string', async () => {
    const calls = fakeApi({ 'GET /deals': { items: [], total: 0 } })
    const { wrapper } = setup()
    const { result } = renderHook(() => useList('deals', { q: 'acme', page: 2, stage: '' }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.data).toEqual({ items: [], total: 0 }))
    expect(calls[0].path).toBe('/deals?q=acme&page=2')
  })

  it('useRecord waits for an id', async () => {
    const calls = fakeApi({ 'GET /deals/3': { id: 3 } })
    const { wrapper } = setup()
    const idle = renderHook(() => useRecord('deals', undefined), { wrapper })
    expect(idle.result.current.fetchStatus).toBe('idle')
    const { result } = renderHook(() => useRecord('deals', 3), { wrapper })
    await waitFor(() => expect(result.current.data).toEqual({ id: 3 }))
    expect(calls).toHaveLength(1)
  })

  it('useDeleteImpact is off until enabled and given an id', async () => {
    const calls = fakeApi({ 'GET /deals/3/delete-impact': { activities: 2 } })
    const { wrapper } = setup()
    const off = renderHook(() => useDeleteImpact('deals', 3, false), { wrapper })
    expect(off.result.current.fetchStatus).toBe('idle')
    const { result } = renderHook(() => useDeleteImpact('deals', 3), { wrapper })
    await waitFor(() => expect(result.current.data).toEqual({ activities: 2 }))
    expect(calls).toHaveLength(1)
  })

  it('usePipeline, useDashboard and useLookup fetch their endpoints', async () => {
    const calls = fakeApi({
      'GET /pipeline': { columns: [] },
      'GET /dashboard': { today: '2026-01-01' },
      'GET /lookups/organizations': [{ id: 1, name: 'Acme' }],
    })
    const { wrapper } = setup()
    const pipeline = renderHook(() => usePipeline(), { wrapper })
    const dashboard = renderHook(() => useDashboard(), { wrapper })
    const lookup = renderHook(() => useLookup('organizations', { q: 'ac', limit: 5 }), {
      wrapper,
    })
    const disabled = renderHook(() => useLookup('industries', {}, false), { wrapper })
    await waitFor(() => expect(pipeline.result.current.data).toEqual({ columns: [] }))
    await waitFor(() => expect(dashboard.result.current.data).toEqual({ today: '2026-01-01' }))
    await waitFor(() => expect(lookup.result.current.data).toEqual([{ id: 1, name: 'Acme' }]))
    expect(disabled.result.current.fetchStatus).toBe('idle')
    expect(calls.map((c) => c.path)).toContain('/lookups/organizations?q=ac&limit=5')
  })

  it('useTimeline pages forward while there is more', async () => {
    const calls = fakeApi({
      'GET /deals/1/timeline': { items: [{ id: 1 }], total: 2, has_more: true },
    })
    const { wrapper } = setup()
    const { result } = renderHook(() => useTimeline('deals', 1), { wrapper })
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(1))
    expect(result.current.hasNextPage).toBe(true)
    await act(() => result.current.fetchNextPage())
    expect(calls.map((c) => c.path)).toEqual([
      '/deals/1/timeline?offset=0&limit=50',
      '/deals/1/timeline?offset=50&limit=50',
    ])
  })

  it('useTimeline stops at the last page and waits for an id', async () => {
    fakeApi({ 'GET /deals/1/timeline': { items: [], total: 0, has_more: false } })
    const { wrapper } = setup()
    const { result } = renderHook(() => useTimeline('deals', 1), { wrapper })
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.hasNextPage).toBe(false)
    const idle = renderHook(() => useTimeline('deals', undefined), { wrapper })
    expect(idle.result.current.fetchStatus).toBe('idle')
  })
})

describe('mutation hooks', () => {
  it('create, update, move and the activity mutations send the right requests', async () => {
    const calls = fakeApi({
      'POST /deals': { id: 1 },
      'PATCH /deals/1': { id: 1 },
      'DELETE /deals/1': undefined,
      'POST /deals/1/move': { id: 1 },
      'POST /contacts/2/activities': { id: 9 },
      'PATCH /activities/9': { id: 9 },
      'DELETE /activities/9': undefined,
    })
    const { wrapper } = setup()
    const create = renderHook(() => useCreate('deals'), { wrapper })
    const update = renderHook(() => useUpdate('deals'), { wrapper })
    const remove = renderHook(() => useDelete('deals'), { wrapper })
    const move = renderHook(() => useMoveDeal(), { wrapper })
    const log = renderHook(() => useLogActivity('contacts', 2), { wrapper })
    const edit = renderHook(() => useUpdateActivity(), { wrapper })
    const removeActivity = renderHook(() => useDeleteActivity(), { wrapper })

    await act(() => create.result.current.mutateAsync({ name: 'A' }))
    await act(() => update.result.current.mutateAsync({ id: 1, body: { name: 'B' } }))
    await act(() => remove.result.current.mutateAsync(1))
    await act(() => move.result.current.mutateAsync({ id: 1, stage: 'won', above_id: 4 }))
    await act(() => log.result.current.mutateAsync({ type: 'note' }))
    await act(() => edit.result.current.mutateAsync({ id: 9, body: { done: true } }))
    await act(() => removeActivity.result.current.mutateAsync(9))

    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      'POST /deals',
      'PATCH /deals/1',
      'DELETE /deals/1',
      'POST /deals/1/move',
      'POST /contacts/2/activities',
      'PATCH /activities/9',
      'DELETE /activities/9',
    ])
    expect(calls[3].body).toEqual({ stage: 'won', above_id: 4 })
  })

  it('a saved change refreshes the queries on screen', async () => {
    let name = 'Old'
    const calls = fakeApi({
      'GET /deals/1': () => ({ id: 1, name }),
      'PATCH /deals/1': () => {
        name = 'New'
        return { id: 1, name }
      },
    })
    const { wrapper } = setup()
    const record = renderHook(() => useRecord('deals', 1), { wrapper })
    const update = renderHook(() => useUpdate('deals'), { wrapper })
    await waitFor(() => expect(record.result.current.data).toEqual({ id: 1, name: 'Old' }))
    await act(() => update.result.current.mutateAsync({ id: 1, body: { name: 'New' } }))
    await waitFor(() => expect(record.result.current.data).toEqual({ id: 1, name: 'New' }))
    expect(calls.filter((c) => c.method === 'GET')).toHaveLength(2)
  })

  it('deleting a record drops its own queries instead of refetching them', async () => {
    const calls = fakeApi({ 'GET /deals/1': { id: 1 }, 'DELETE /deals/1': undefined })
    const { client, wrapper } = setup()
    const record = renderHook(() => useRecord('deals', 1), { wrapper })
    const remove = renderHook(() => useDelete('deals'), { wrapper })
    await waitFor(() => expect(record.result.current.data).toBeDefined())
    await act(() => remove.result.current.mutateAsync(1))
    expect(client.getQueryData(['deals', 'record', 1])).toBeUndefined()
    expect(calls.filter((c) => c.method === 'GET')).toHaveLength(1)
  })
})
