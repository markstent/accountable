import { expect, type APIRequestContext } from '@playwright/test'
import type { Contact, Deal, Organization, Activity } from '../../frontend/src/lib/api'

/** A name no other test uses, so tests can share one database. */
export const uniq = (prefix: string) => `${prefix} ${Date.now()}${Math.floor(Math.random() * 1000)}`

export async function post<T>(request: APIRequestContext, path: string, data: object): Promise<T> {
  const r = await request.post(`/api${path}`, { data })
  expect(r.status(), await r.text()).toBe(201)
  return (await r.json()) as T
}

export async function get<T>(request: APIRequestContext, path: string): Promise<T> {
  const r = await request.get(`/api${path}`)
  expect(r.ok(), await r.text()).toBe(true)
  return (await r.json()) as T
}

export const createOrg = (request: APIRequestContext, name: string, extra: object = {}) =>
  post<Organization>(request, '/organizations', { name, ...extra })
export const createContact = (request: APIRequestContext, name: string, extra: object = {}) =>
  post<Contact>(request, '/contacts', { name, ...extra })
export const createDeal = (request: APIRequestContext, name: string, extra: object = {}) =>
  post<Deal>(request, '/deals', { name, ...extra })
export const logActivity = (
  request: APIRequestContext,
  kind: 'contacts' | 'deals',
  id: number,
  description: string,
  extra: object = {},
) => post<Activity>(request, `/${kind}/${id}/activities`, { type: 'note', description, ...extra })

/** Local date as YYYY-MM-DD, `days` from today. */
export function localDate(days = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** "1-50 of N" as the table shows it. */
export const rangeText = (page: number, total: number) => {
  const start = (page - 1) * 50 + 1
  const end = Math.min(page * 50, total)
  return start === end ? `${start} of ${total}` : `${start}-${end} of ${total}`
}
