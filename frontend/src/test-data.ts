import type {
  Activity,
  Contact,
  ContactPage,
  Dashboard,
  Deal,
  Month,
  Organization,
  Page,
  Pipeline,
} from './lib/api'

/** Builders for API records: a plausible default, with any field overridden per test. */
export const organization = (over: Partial<Organization> = {}): Organization => ({
  id: 1,
  name: 'Northwind',
  website: 'https://www.northwind.example/',
  industry: 'Logistics',
  notes: null,
  contact_count: 2,
  open_deal_count: 1,
  created_at: '2026-01-01T00:00:00',
  updated_at: '2026-01-01T00:00:00',
  ...over,
})

export const contact = (over: Partial<Contact> = {}): Contact => ({
  id: 1,
  name: 'Ada Lovelace',
  email: 'ada@northwind.example',
  phone: '555 0100',
  job_title: 'Buyer',
  status: 'lead',
  organization_id: 1,
  organization_name: 'Northwind',
  deal_count: 1,
  created_at: '2026-01-01T00:00:00',
  updated_at: '2026-01-01T00:00:00',
  ...over,
})

export const deal = (over: Partial<Deal> = {}): Deal => ({
  id: 1,
  name: 'Fleet renewal',
  organization_id: 1,
  organization_name: 'Northwind',
  contact_id: 1,
  contact_name: 'Ada Lovelace',
  stage: 'proposal',
  value_cents: 4_850_000,
  probability: 50,
  expected_cents: 2_425_000,
  close_date: '2026-12-20',
  is_late: false,
  position: 0,
  created_at: '2026-01-01T00:00:00',
  updated_at: '2026-01-01T00:00:00',
  ...over,
})

export const activity = (over: Partial<Activity> = {}): Activity => ({
  id: 1,
  type: 'note',
  description: 'Sent the quote',
  occurred_at: '2026-11-30T09:14:00',
  follow_up_date: null,
  done: false,
  from_stage: null,
  to_stage: null,
  contact_id: 1,
  contact_name: 'Ada Lovelace',
  deal_id: null,
  deal_name: null,
  is_overdue: false,
  ...over,
})

export const page = <T>(items: T[]): Page<T> => ({
  items,
  total: items.length,
  page: 1,
  page_size: 50,
})

export const contactPage = (items: Contact[]): ContactPage => ({
  ...page(items),
  status_counts: { all: items.length, lead: items.length, qualified: 0, customer: 0 },
})

export const timeline = (items: Activity[], has_more = false) => ({
  items,
  total: items.length,
  has_more,
})

export const pipeline = (deals: Deal[]): Pipeline => ({
  open_total_cents: 9_700_000,
  open_expected_cents: 4_850_000,
  columns: (['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const).map(
    (stage) => {
      const inStage = deals.filter((d) => d.stage === stage)
      return {
        stage,
        count: inStage.length,
        total_cents: inStage.reduce((sum, d) => sum + d.value_cents, 0),
        expected_cents: inStage.reduce((sum, d) => sum + d.expected_cents, 0),
        deals: inStage,
      }
    },
  ),
})

/** Twelve months, Jan to Dec 2026; `revenue` is each month's revenue in cents, `won`/`lost` each month's count. */
export const months = (revenue = 0, won = 0, lost = 0): Month[] =>
  Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    revenue_cents: revenue,
    won,
    lost,
    pipeline_added_cents: 100_000,
    expected_added_cents: 50_000,
  }))

export const dashboard = (over: Partial<Dashboard> = {}): Dashboard => ({
  today: '2026-12-01',
  revenue_this_month_cents: 1_500_000,
  revenue_last_month_cents: 1_000_000,
  open_pipeline_cents: 9_700_000,
  open_deal_count: 2,
  expected_revenue_cents: 4_850_000,
  win_rate: 0.5,
  won_count_12m: 3,
  lost_count_12m: 3,
  months: months(1_000_000, 1, 1),
  funnel: [
    { stage: 'new', count: 4, value_cents: 8_000_000 },
    { stage: 'qualified', count: 2, value_cents: 4_000_000 },
    { stage: 'won', count: 1, value_cents: 1_000_000 },
  ],
  follow_ups: { overdue: [], upcoming: [] },
  recent: [],
  ...over,
})
