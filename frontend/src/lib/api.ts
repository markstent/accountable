export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type Status = 'lead' | 'qualified' | 'customer'
export type ActivityKind = 'note' | 'call' | 'email' | 'stage_change'
export type Kind = 'organizations' | 'contacts' | 'deals'

export type Organization = {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count: number
  open_deal_count: number
  created_at: string
  updated_at: string
}

export type Contact = {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: Status
  organization_id: number | null
  organization_name: string | null
  deal_count: number
  created_at: string
  updated_at: string
}

export type Deal = {
  id: number
  name: string
  organization_id: number | null
  organization_name: string | null
  contact_id: number | null
  contact_name: string | null
  stage: Stage
  value_cents: number
  probability: number
  expected_cents: number
  close_date: string | null
  is_late: boolean
  position: number
  created_at: string
  updated_at: string
}

export type Activity = {
  id: number
  type: ActivityKind
  description: string | null
  occurred_at: string
  follow_up_date: string | null
  done: boolean
  from_stage: Stage | null
  to_stage: Stage | null
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
  is_overdue: boolean
}

export type Page<T> = { items: T[]; total: number; page: number; page_size: number }
export type ContactPage = Page<Contact> & { status_counts: Record<'all' | Status, number> }
export type Timeline = { items: Activity[]; total: number; has_more: boolean }

export type OrganizationImpact = { contacts: number; deals: number }
export type ContactImpact = { deals: number; activities: number }
export type DealImpact = { activities: number }

export type Column = {
  stage: Stage
  count: number
  total_cents: number
  expected_cents: number
  deals: Deal[]
}
export type Pipeline = {
  open_total_cents: number
  open_expected_cents: number
  columns: Column[]
}

export type Month = {
  month: string
  revenue_cents: number
  won: number
  lost: number
  pipeline_added_cents: number
  expected_added_cents: number
}
export type FunnelStep = { stage: Stage; count: number; value_cents: number }
export type Dashboard = {
  today: string
  revenue_this_month_cents: number
  revenue_last_month_cents: number
  open_pipeline_cents: number
  open_deal_count: number
  expected_revenue_cents: number
  win_rate: number | null
  won_count_12m: number
  lost_count_12m: number
  months: Month[]
  funnel: FunnelStep[]
  follow_ups: { overdue: Activity[]; upcoming: Activity[] }
  recent: Activity[]
}

export type OrgLookup = { id: number; name: string }
export type ContactLookup = {
  id: number
  name: string
  organization_id: number | null
  organization_name: string | null
}

export type RecordOf = { organizations: Organization; contacts: Contact; deals: Deal }
export type ListOf = {
  organizations: Page<Organization>
  contacts: ContactPage
  deals: Page<Deal>
}
export type ImpactOf = {
  organizations: OrganizationImpact
  contacts: ContactImpact
  deals: DealImpact
}

export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string>
  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type ValidationDetail = { loc?: unknown; msg?: string } | null

function fromDetail(status: number, detail: unknown): ApiError {
  if (typeof detail === 'string') return new ApiError(status, detail)
  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {}
    for (const d of detail as ValidationDetail[]) {
      const field = Array.isArray(d?.loc) ? String(d.loc[d.loc.length - 1]) : ''
      if (field && !(field in fieldErrors)) fieldErrors[field] = d?.msg ?? 'Invalid value'
    }
    return new ApiError(status, 'Please check the highlighted fields', fieldErrors)
  }
  return new ApiError(status, 'Something went wrong. Please try again.')
}

export async function api<T>(
  path: string,
  { method = 'GET', body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, "Can't reach Accountable. Is it still running?")
  }
  if (res.status === 204) return undefined as T
  const data = (await res.json().catch(() => null)) as { detail?: unknown } | null
  if (!res.ok) throw fromDetail(res.status, data?.detail)
  return data as T
}

/** Builds "?a=1&b=2", leaving out empty values. */
export function query(params: Record<string, string | number | undefined | null> = {}): string {
  const usp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') usp.set(k, String(v))
  }
  const s = usp.toString()
  return s ? `?${s}` : ''
}
