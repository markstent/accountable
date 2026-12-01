import { differenceInCalendarDays, format, parseISO } from 'date-fns'

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

/** "$48,500" */
export const money = (cents: number) => usd.format(cents / 100)

/** "$950", "$48.5k", "$120k", "$1.2M": one decimal only below 100 of the unit, and never ".0". */
export function moneyShort(cents: number): string {
  const dollars = Math.round(cents / 100)
  const short = (v: number, suffix: string) =>
    `$${v < 100 ? Math.round(v * 10) / 10 : Math.round(v)}${suffix}`
  if (dollars < 1000) return `$${dollars}`
  if (Math.round(dollars / 1000) < 1000) return short(dollars / 1000, 'k')
  return short(dollars / 1_000_000, 'M')
}

// parseISO reads "YYYY-MM-DD" as a local date, unlike new Date("YYYY-MM-DD") which is UTC.
/** "27 Nov 2026" */
export const date = (iso: string) => format(parseISO(iso), 'd MMM yyyy')

/** "Today", "Tomorrow" or "27 Nov 2026" */
export function followUpDate(iso: string, today: Date = new Date()): string {
  const days = differenceInCalendarDays(parseISO(iso), today)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return date(iso)
}

/** "09:14" from a timestamp such as "2026-11-27T09:14:00" */
export const dateTime = (iso: string) => format(parseISO(iso), 'HH:mm')

/** Recent-activity stamp: "Today 09:14", "Yest. 16:48", "25 Nov" this year, "25 Nov 2025" before that. */
export function recentWhen(iso: string, today: Date = new Date()): string {
  const when = parseISO(iso)
  const days = differenceInCalendarDays(today, when)
  if (days === 0) return `Today ${dateTime(iso)}`
  if (days === 1) return `Yest. ${dateTime(iso)}`
  return format(when, when.getFullYear() === today.getFullYear() ? 'd MMM' : 'd MMM yyyy')
}

/** Heading for a timeline day: "Today", "Yesterday" or "27 Nov 2026" (iso starts with YYYY-MM-DD). */
export function dayHeading(iso: string, today: Date = new Date()): string {
  const days = differenceInCalendarDays(today, parseISO(iso.slice(0, 10)))
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return date(iso.slice(0, 10))
}

/** "northwind.example/path" from "https://www.northwind.example/path/" */
export const websiteLabel = (url: string) =>
  url
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '')

/** The address to open: the website as typed, with https:// added when it has no scheme. */
export const websiteHref = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`)

export const count = (n: number) => n.toLocaleString('en-US')

/** Whole-number percent, as stored for probabilities: 34 gives "34%". */
export const percent = (n: number) => `${Math.round(n)}%`

/** "1-50 of 1,240" */
export function range(page: number, pageSize: number, total: number): string {
  if (total === 0) return 'No results'
  const start = (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)
  return start === end
    ? `${count(start)} of ${count(total)}`
    : `${count(start)}-${count(end)} of ${count(total)}`
}
