import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  api,
  query,
  type Activity,
  type ContactLookup,
  type Dashboard,
  type Deal,
  type ImpactOf,
  type Kind,
  type ListOf,
  type OrgLookup,
  type Pipeline,
  type RecordOf,
  type Timeline,
} from './api'

export type ListParams = {
  q?: string
  sort?: string
  dir?: 'asc' | 'desc'
  page?: number
  page_size?: number
  status?: string
  stage?: string
  organization_id?: number
  contact_id?: number
}
type Body = Record<string, unknown>

const TIMELINE_PAGE = 50

/**
 * Almost everything links to everything (counts, timelines, the dashboard), so every
 * saved change refreshes every query on screen. Inactive queries are only marked stale.
 * Not returned, so a mutation never waits on (or fails with) a refetch.
 */
function useRefreshAll() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries()
  }
}

export function useList<K extends Kind>(kind: K, params: ListParams = {}) {
  return useQuery({
    queryKey: [kind, 'list', params],
    queryFn: () => api<ListOf[K]>(`/${kind}${query(params)}`),
    placeholderData: keepPreviousData,
  })
}

export function useRecord<K extends Kind>(kind: K, id: number | undefined) {
  return useQuery({
    queryKey: [kind, 'record', id],
    queryFn: () => api<RecordOf[K]>(`/${kind}/${id}`),
    enabled: id !== undefined,
  })
}

export function useCreate<K extends Kind>(kind: K) {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: (body: Body) => api<RecordOf[K]>(`/${kind}`, { method: 'POST', body }),
    onSuccess: refresh,
  })
}

export function useUpdate<K extends Kind>(kind: K) {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: Body }) =>
      api<RecordOf[K]>(`/${kind}/${id}`, { method: 'PATCH', body }),
    onSuccess: refresh,
  })
}

export function useDelete(kind: Kind) {
  const qc = useQueryClient()
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/${kind}/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => {
      // The record is gone, so its own queries must not refetch (they would 404).
      for (const part of ['record', 'delete-impact', 'timeline']) {
        qc.removeQueries({ queryKey: [kind, part, id] })
      }
      refresh()
    },
  })
}

export function useDeleteImpact<K extends Kind>(kind: K, id: number | undefined, enabled = true) {
  return useQuery({
    queryKey: [kind, 'delete-impact', id],
    queryFn: () => api<ImpactOf[K]>(`/${kind}/${id}/delete-impact`),
    enabled: enabled && id !== undefined,
    gcTime: 0,
  })
}

export function useTimeline(kind: Kind, id: number | undefined) {
  return useInfiniteQuery({
    queryKey: [kind, 'timeline', id],
    queryFn: ({ pageParam }) =>
      api<Timeline>(`/${kind}/${id}/timeline${query({ offset: pageParam, limit: TIMELINE_PAGE })}`),
    initialPageParam: 0,
    getNextPageParam: (last, _all, lastParam) =>
      last.has_more ? lastParam + TIMELINE_PAGE : undefined,
    enabled: id !== undefined,
  })
}

export function useLogActivity(parentKind: 'contacts' | 'deals', parentId: number) {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: (body: Body) =>
      api<Activity>(`/${parentKind}/${parentId}/activities`, { method: 'POST', body }),
    onSuccess: refresh,
  })
}

export function useUpdateActivity() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: Body }) =>
      api<Activity>(`/activities/${id}`, { method: 'PATCH', body }),
    onSuccess: refresh,
  })
}

export function useDeleteActivity() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/activities/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  })
}

export const usePipeline = () =>
  useQuery({ queryKey: ['pipeline'], queryFn: () => api<Pipeline>('/pipeline') })

// The instant update and the rollback live in the board; this only sends the move and refreshes.
export function useMoveDeal() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: number
      stage: string
      above_id?: number | null
      below_id?: number | null
    }) => api<Deal>(`/deals/${id}/move`, { method: 'POST', body }),
    onSettled: refresh,
  })
}

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard') })

type LookupOf = { organizations: OrgLookup[]; contacts: ContactLookup[]; industries: string[] }

export function useLookup<K extends keyof LookupOf>(
  kind: K,
  params: { q?: string; organization_id?: number; limit?: number } = {},
  enabled = true,
) {
  return useQuery({
    queryKey: ['lookups', kind, params],
    queryFn: () => api<LookupOf[K]>(`/lookups/${kind}${query(params)}`),
    enabled,
    placeholderData: keepPreviousData,
  })
}
