import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { APIRequestContext, Page } from '@playwright/test'
import type { Dashboard, Deal, Page as Paged } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import { startApp } from './support/app'
import { createDeal, get, localDate, logActivity, uniq } from './support/api'
import { dragListening } from './support/keyboard'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`
const monthYear = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`
const dash = (request: APIRequestContext) => get<Dashboard>(request, '/dashboard')
const tile = (page: Page, label: string) => page.locator('.tile').filter({ hasText: label })
const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })
const followUp = (page: Page, text: string) => page.locator('.dl-fu').filter({ hasText: text })

async function allDeals(request: APIRequestContext) {
  const items: Deal[] = []
  for (let p = 1; ; p++) {
    const r = await get<Paged<Deal>>(request, `/deals?page=${p}&page_size=200`)
    items.push(...r.items)
    if (items.length >= r.total) return items
  }
}

test('every tile figure matches the API and the Deals list', async ({ page, request }) => {
  await page.goto('/')
  const d = await dash(request)
  const deals = await allDeals(request)
  const open = deals.filter((x) => !['won', 'lost'].includes(x.stage))
  const month = d.today.slice(0, 7)
  const won = deals.filter((x) => x.stage === 'won' && x.close_date?.startsWith(month))
  expect(d.open_pipeline_cents).toBe(open.reduce((s, x) => s + x.value_cents, 0))
  expect(d.open_deal_count).toBe(open.length)
  expect(d.revenue_this_month_cents).toBe(won.reduce((s, x) => s + x.value_cents, 0))

  await expect(tile(page, 'Revenue won this month').locator('.tile-value')).toHaveText(
    usd(d.revenue_this_month_cents),
  )
  await expect(tile(page, 'Open pipeline').locator('.tile-value')).toHaveText(
    usd(d.open_pipeline_cents),
  )
  await expect(tile(page, 'Open pipeline').locator('.tile-line')).toHaveText(
    `across ${d.open_deal_count} open ${d.open_deal_count === 1 ? 'deal' : 'deals'}`,
  )
  await expect(tile(page, 'Expected revenue').locator('.tile-value')).toHaveText(
    usd(d.expected_revenue_cents),
  )
  await expect(tile(page, 'Win rate').locator('.tile-value')).toHaveText(
    `${Math.round(d.win_rate! * 100)}%`,
  )

  await expect(page.locator('.tile')).toHaveCount(4)
  for (const svg of await page.locator('.tile svg.spark').all()) {
    const points = (await svg.locator('polyline').getAttribute('points'))!
    expect(points.split(' ')).toHaveLength(12)
    expect(points).not.toContain('NaN')
    await expect(svg.locator('circle')).toHaveCount(1)
  }
})

test('marking a deal won on the board updates the dashboard without a reload', async ({
  page,
  request,
}) => {
  const name = uniq('Dash Won')
  const deal = await createDeal(request, name, { stage: 'negotiation', value_cents: 123400 })
  const before = await dash(request)
  await page.goto('/')
  await expect(tile(page, 'Revenue won this month').locator('.tile-value')).toHaveText(
    usd(before.revenue_this_month_cents),
  )

  await nav(page, 'Pipeline').click()
  const card = page.locator('a.card:not(.overlay)', { hasText: name })
  await card.focus()
  const said = (t: string) => expect(page.locator('[aria-live]').first()).toHaveText(t)
  await page.keyboard.press('Space')
  await said(`${name} is over Negotiation, position 1`)
  await dragListening(page)
  await page.keyboard.press('ArrowRight')
  await said(`${name} is over Won, position 1`)
  const saved = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/pipeline' && r.request().method() === 'GET',
  )
  await page.keyboard.press('Space')
  await saved
  await expect(
    page.locator('section.col[data-stage="won"] a.card', { hasText: name }),
  ).toBeVisible()

  await nav(page, 'Dashboard').click()
  const after = await dash(request)
  expect(after.revenue_this_month_cents - before.revenue_this_month_cents).toBe(deal.value_cents)
  await expect(tile(page, 'Revenue won this month').locator('.tile-value')).toHaveText(
    usd(after.revenue_this_month_cents),
  )
  await expect(tile(page, 'Win rate').locator('.tile-value')).toHaveText(
    `${Math.round(after.win_rate! * 100)}%`,
  )
  const row = page.locator('.dl-ra').filter({ hasText: name })
  await expect(row).toContainText('Moved from Negotiation to Won')
  await expect(row.getByRole('link', { name })).toHaveAttribute('href', `/deals/${deal.id}`)
})

test('a follow-up for tomorrow is upcoming and an old one is overdue and first', async ({
  page,
  request,
}) => {
  const deal = await createDeal(request, uniq('Dash FU Deal'))
  const soon = uniq('Call back')
  const late = uniq('Chase')
  await logActivity(request, 'deals', deal.id, late, { follow_up_date: localDate(-1) })

  await page.goto(`/deals/${deal.id}`)
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.getByLabel('Description').fill(soon)
  await form.getByLabel('Follow-up date').fill(localDate(1))
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(page.getByText('Activity logged').first()).toBeVisible()

  await nav(page, 'Dashboard').click()
  const upcoming = followUp(page, soon)
  await expect(upcoming).toContainText('Tomorrow')
  await expect(upcoming.locator('.dl-tag')).toHaveCount(0)
  await expect(upcoming.getByRole('link', { name: deal.name })).toHaveAttribute(
    'href',
    `/deals/${deal.id}`,
  )
  const overdue = followUp(page, late)
  await expect(overdue.locator('.dl-tag')).toHaveText('Overdue')
  const order = await page.locator('.dl-fu .dl-t1').allTextContents()
  expect(order.indexOf(late)).toBeGreaterThanOrEqual(0)
  expect(order.indexOf(late)).toBeLessThan(order.indexOf(soon))
  const d = await dash(request)
  expect(order.slice(0, d.follow_ups.overdue.length)).toContain(late)
  await expect(page.locator('.dl-fu').first().locator('.dl-tag')).toHaveText('Overdue')
})

test('ticking a follow-up fades it out, and Undo brings it back', async ({ page, request }) => {
  const deal = await createDeal(request, uniq('Dash Tick Deal'))
  const text = uniq('Tick me')
  await logActivity(request, 'deals', deal.id, text, { follow_up_date: localDate(1) })
  const isOpen = async () =>
    (await dash(request)).follow_ups.upcoming.some((a) => a.description === text)
  expect(await isOpen()).toBe(true)

  await page.goto('/')
  const row = followUp(page, text)
  await expect(row).toBeVisible()
  // Hold the save so the fade is what's on screen.
  let release!: () => void
  const gate = new Promise<void>((r) => (release = r))
  await page.route('**/api/activities/*', async (route) => {
    await gate
    await route.continue()
  })
  await page.getByRole('checkbox', { name: `Mark "${text}" done` }).check()
  await expect(row).toHaveCSS('opacity', '0')
  release()

  // The toast gives Undo for 5 seconds. Rest the pointer on it at once, which pauses that
  // timer as it does for a person, so a slow refresh below can't let it expire before the click.
  await page.getByText('Follow-up marked done').hover()
  await expect(row).toHaveCount(0)
  expect(await isOpen()).toBe(false)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row).toBeVisible()
  await expect(row).toHaveCSS('opacity', '1')
  await expect.poll(isOpen).toBe(true)
})

test('the charts and funnel are drawn, with tooltips and exact figures', async ({
  page,
  request,
}) => {
  await page.goto('/')
  const d = await dash(request)
  const revenue = page.locator('section[aria-labelledby="revenue-title"]')
  const wonLost = page.locator('section[aria-labelledby="wonlost-title"]')

  await expect(revenue.getByRole('img')).toHaveAttribute(
    'aria-label',
    /^Revenue won per month, .* \d{4} to .* \d{4}$/,
  )
  await expect(revenue.locator('path.recharts-area-curve')).toHaveCount(1)
  await expect(revenue.locator('.recharts-area-dot')).toHaveCount(12)
  await expect(
    revenue.locator('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value').first(),
  ).toBeVisible()
  const ticks = await revenue
    .locator('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value')
    .allTextContents()
  expect(ticks.some((t) => /^\$\d+(\.\d)?k$/.test(t))).toBe(true)
  const xTicks = await revenue
    .locator('.recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value')
    .allTextContents()
  expect(xTicks).toEqual(d.months.map((m) => MONTHS[Number(m.month.slice(5)) - 1]))

  const last = d.months[11]
  await revenue.locator('.recharts-area-dot').last().hover()
  await expect(page.locator('.chart-tip')).toHaveText(
    `${monthYear(last.month)}${usd(last.revenue_cents)}`,
  )

  await expect(wonLost.getByRole('img')).toHaveAttribute(
    'aria-label',
    /^Deals won and lost per month/,
  )
  const bars = wonLost.locator('.recharts-bar').first().locator('.recharts-bar-rectangle')
  await expect(bars).toHaveCount(12)
  const i = d.months.findIndex((m) => m.won > 0)
  expect(i).toBeGreaterThanOrEqual(0)
  await bars.nth(i).hover()
  await expect(page.locator('.chart-tip')).toHaveText(
    `${monthYear(d.months[i].month)}Won ${d.months[i].won} · Lost ${d.months[i].lost}`,
  )
  await expect(
    wonLost.locator('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value').first(),
  ).toBeVisible()
  const yTicks = await wonLost
    .locator('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value')
    .allTextContents()
  expect(yTicks.every((t) => /^\d+$/.test(t))).toBe(true)

  const labels = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won']
  const bar = page.locator('.fn-bar')
  await expect(bar).toHaveCount(5)
  for (const [n, s] of d.funnel.entries()) {
    await expect(bar.nth(n)).toHaveAttribute(
      'title',
      `${labels[n]}: ${usd(s.value_cents)}, ${s.count} ${s.count === 1 ? 'deal' : 'deals'}`,
    )
    await expect(page.locator('.fn-label').nth(n)).toContainText(labels[n])
  }
})

test('the layout matches mockup B at 1440 and does not scroll sideways at 360', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.locator('.recharts-surface').first()).toBeVisible()
  const box = async (sel: string) =>
    page
      .locator(sel)
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))
  const tiles = await box('.tile')
  expect(tiles).toHaveLength(4)
  expect(new Set(tiles.map((t) => Math.round(t.top))).size).toBe(1)
  const [rev, fun] = await box('.row2 > .panel')
  expect(Math.abs(rev.top - fun.top)).toBeLessThan(1)
  expect(rev.width / fun.width).toBeGreaterThan(1.9)
  expect(rev.width / fun.width).toBeLessThan(2.1)
  const row3 = await box('.row3 > .panel')
  expect(row3).toHaveLength(3)
  expect(new Set(row3.map((p) => Math.round(p.top))).size).toBe(1)
  expect(row3[0].left).toBeLessThan(row3[1].left)
  expect(row3[1].left).toBeLessThan(row3[2].left)
  expect(row3[0].top).toBeGreaterThan(rev.bottom)

  await page.setViewportSize({ width: 360, height: 800 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true)
})

test('the follow-ups list ends on a whole row at 1440', async ({ page, request }) => {
  const deal = await createDeal(request, uniq('Cut Row Deal'), { stage: 'new' })
  for (let i = 0; i < 9; i++)
    await logActivity(request, 'deals', deal.id, uniq('Cut row'), {
      follow_up_date: localDate(-1 - i),
    })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.locator('.dl-fu').first()).toBeVisible()
  const cut = await page.locator('.dl-scroll').evaluate((el) => {
    const box = el.getBoundingClientRect()
    const rows = [...el.querySelectorAll('.dl-row')].map((r) => r.getBoundingClientRect())
    const partly = rows.filter((r) => r.top < box.bottom - 1 && r.bottom > box.bottom + 1)
    return { partly: partly.length, scrolls: el.scrollHeight > el.clientHeight }
  })
  expect(cut.scrolls).toBe(true)
  expect(cut.partly, 'a row is cut by the bottom edge of the follow-ups').toBe(0)
})

test.describe('an empty database, on its own app copy', () => {
  test.describe.configure({ mode: 'serial' })
  let dir: string
  let app: Awaited<ReturnType<typeof startApp>>
  test.beforeAll(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'accountable-empty-'))
    const db = path.join(dir, 'empty.db')
    // An existing (empty) file stops the app from filling a new database with sample data.
    await fs.writeFile(db, '')
    app = await startApp({ apiPort: 8105, webPort: 5178, db })
  })
  test.afterAll(async () => {
    await app?.stop()
    await fs.rm(dir, { recursive: true, force: true })
  })

  test('shows empty states, not broken charts', async ({ page }) => {
    await page.goto(app.url)
    await expect(page.getByText('No deals won in the last 12 months')).toBeVisible()
    await expect(page.getByText('No deals closed in the last 12 months')).toBeVisible()
    await expect(page.getByText('No deals created in the last 12 months')).toBeVisible()
    await expect(page.getByText('No follow-ups due')).toBeVisible()
    await expect(page.getByText('Nothing logged yet')).toBeVisible()
    await expect(page.locator('svg.recharts-surface')).toHaveCount(0)
    await expect(page.locator('.fn-bar')).toHaveCount(0)

    await expect(tile(page, 'Revenue won this month').locator('.tile-value')).toHaveText('$0')
    await expect(tile(page, 'Revenue won this month').locator('.tile-line')).toContainText(
      'nothing won in',
    )
    await expect(tile(page, 'Open pipeline').locator('.tile-value')).toHaveText('$0')
    await expect(tile(page, 'Open pipeline').locator('.tile-line')).toHaveText(
      'across 0 open deals',
    )
    await expect(tile(page, 'Expected revenue').locator('.tile-value')).toHaveText('$0')
    await expect(tile(page, 'Win rate').locator('.tile-value')).toHaveText('-')
    await expect(tile(page, 'Win rate').locator('.tile-line')).toHaveText(
      'no deals closed in 12 months',
    )
    for (const svg of await page.locator('.tile svg.spark polyline').all()) {
      expect(await svg.getAttribute('points')).not.toContain('NaN')
    }
  })
})
