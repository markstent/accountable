import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'

/** A fake backend: `"GET /deals"` → the JSON body, or a function of the request body. */
export type FakeRoutes = Record<string, unknown>

export type Call = { method: string; path: string; body: unknown }

/**
 * Replaces fetch with a fake backend. Keys are "METHOD /path" without "/api" and the query
 * string; a value is the JSON reply, a function of the request body, or a Response.
 * Returns every call made, so tests can assert on what the UI sent.
 */
export function fakeApi(routes: FakeRoutes): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET'
      const path = url.replace(/^\/api/, '').split('?')[0]
      const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined
      calls.push({ method, path: url.replace(/^\/api/, ''), body })
      const key = `${method} ${path}`
      if (!(key in routes)) return Promise.resolve(Response.json({ detail: key }, { status: 404 }))
      const reply = routes[key]
      const value = typeof reply === 'function' ? (reply as (b: unknown) => unknown)(body) : reply
      if (value instanceof Response) return Promise.resolve(value)
      if (value === undefined) return Promise.resolve(new Response(null, { status: 204 }))
      return Promise.resolve(Response.json(value, { status: method === 'POST' ? 201 : 200 }))
    }),
  )
  return calls
}

/** Renders `ui` at `route` inside a fresh query client and router. */
export function renderWithApp(
  ui: ReactElement,
  { route = '/', path = '*' }: { route?: string; path?: string } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
