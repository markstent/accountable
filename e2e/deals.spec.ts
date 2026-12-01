import type { Page } from '@playwright/test'
import type { Deal, Page as Paged } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import {
  createContact,
  createDeal,
  createOrg,
  get,
  localDate,
  rangeText,
  uniq,
} from './support/api'

const search = (page: Page, q: string) => page.getByRole('searchbox', { name: 'Search' }).fill(q)
const row = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name })
const find = async (request: Parameters<typeof get>[0], name: string) =>
  (await get<Paged<Deal>>(request, `/deals?q=${encodeURIComponent(name)}`)).items[0]

test('add a deal with only a name', async ({ page, request }) => {
  const name = uniq('Name Only Deal')
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Deal saved')).toBeVisible()
  await search(page, name)
  await expect(row(page, name)).toHaveCount(1)
  await expect(row(page, name)).toContainText('No organization')
  await expect(row(page, name)).toContainText('No contact')
  await expect(row(page, name)).toContainText('New')
  await expect(row(page, name)).toContainText('$0')
  const deal = await find(request, name)
  expect(deal.organization_id).toBeNull()
  expect(deal.contact_id).toBeNull()
})

test('search, sort and paging live in the address', async ({ page, request }) => {
  const a = uniq('Findable Deal')
  await createDeal(request, a)
  await page.goto('/deals')
  await search(page, a)
  await expect(page).toHaveURL(/q=Findable/)
  await expect(row(page, a)).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page).not.toHaveURL(/q=/)

  const { total } = await get<Paged<Deal>>(request, '/deals')
  expect(total).toBeGreaterThan(50)
  const foot = page.locator('.tbl-foot .num')
  await expect(foot).toHaveText(rangeText(1, total))
  await expect(page.getByRole('columnheader', { name: 'Close date' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await page.getByRole('button', { name: 'Value' }).click()
  await page.getByRole('button', { name: 'Value' }).click()
  await expect(page).toHaveURL(/sort=value/)
  await expect(page).toHaveURL(/dir=desc/)
  const top = await get<Paged<Deal>>(request, '/deals?sort=value&dir=desc')
  await expect(page.getByRole('row').nth(1)).toContainText(top.items[0].name)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(foot).toHaveText(rangeText(2, total))
  await page.reload()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByRole('columnheader', { name: 'Value' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await page.goBack()
  await expect(foot).toHaveText(rangeText(1, total))
})

test('a late deal shows Late and a Raspberry date', async ({ page, request }) => {
  const name = uniq('Late Deal')
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add deal' })
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Close date').fill(localDate(-10))
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Deal saved')).toBeVisible()
  await search(page, name)
  const late = row(page, name)
  await expect(late).toContainText('Late')
  await expect(late.locator('.late-date')).toHaveCSS('color', 'rgb(200, 36, 77)')
  expect((await find(request, name)).is_late).toBe(true)

  const open = uniq('Future Deal')
  await createDeal(request, open, { close_date: localDate(10) })
  await search(page, open)
  await expect(row(page, open)).toHaveCount(1)
  await expect(row(page, open)).not.toContainText('Late')
})

test('changing the stage in the form sets the probability and a hand-set one is kept', async ({
  page,
  request,
}) => {
  const name = uniq('Stage Deal')
  await createDeal(request, name)
  await page.goto('/deals')
  await search(page, name)

  await page.getByRole('button', { name: `Edit ${name}` }).click()
  let dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await expect(dialog.getByLabel('Probability')).toHaveValue('10')
  await dialog.getByLabel('Stage').selectOption({ label: 'Negotiation' })
  await expect(dialog.getByLabel('Probability')).toHaveValue('75')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Deal saved')).toBeVisible()
  await expect(dialog).toBeHidden()
  await expect(row(page, name)).toContainText('75%')
  expect((await find(request, name)).probability).toBe(75)

  await page.getByRole('button', { name: `Edit ${name}` }).click()
  dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await dialog.getByLabel('Stage').selectOption({ label: 'Proposal' })
  await expect(dialog.getByLabel('Probability')).toHaveValue('50')
  await dialog.getByLabel('Probability').fill('60')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(row(page, name)).toContainText('60%')
  const deal = await find(request, name)
  expect(deal.stage).toBe('proposal')
  expect(deal.probability).toBe(60)

  // Saving again without touching the stage keeps the hand-set 60.
  await page.getByRole('button', { name: `Edit ${name}` }).click()
  dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await dialog.getByLabel('Value').fill('1000')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(row(page, name)).toContainText('$1,000')
  expect((await find(request, name)).probability).toBe(60)
})

test('closing a deal with a past close date in the same save keeps that date', async ({
  page,
  request,
}) => {
  const name = uniq('Closed Past Deal')
  const deal = await createDeal(request, name, { close_date: localDate(10) })
  const past = localDate(-3)
  await page.goto('/deals')
  await search(page, name)
  await page.getByRole('button', { name: `Edit ${name}` }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await dialog.getByLabel('Stage').selectOption({ label: 'Won' })
  await dialog.getByLabel('Close date').fill(past)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  expect((await find(request, name)).close_date).toBe(past)
  await page.goto(`/deals/${deal.id}`)
  const [y, m, d] = past.split('-').map(Number)
  const month = new Date(y, m - 1, d).toLocaleString('en-US', { month: 'short' })
  await expect(page.locator('.fact').filter({ hasText: 'Close date' })).toContainText(
    `${d} ${month} ${y}`,
  )
})

test('delete a deal from its row', async ({ page, request }) => {
  const name = uniq('Doomed Deal')
  const deal = await createDeal(request, name)
  await page.goto('/deals')
  await search(page, name)
  await page.getByRole('button', { name: `Delete ${name}` }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('It has no activities.')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(`${name} deleted`)).toBeVisible()
  await expect(row(page, name)).toHaveCount(0)
  expect((await request.get(`/api/deals/${deal.id}`)).status()).toBe(404)
})

test('the deal page shows the facts', async ({ page, request }) => {
  const org = await createOrg(request, uniq('Facts Org'))
  const contact = await createContact(request, uniq('Facts Contact'))
  const name = uniq('Facts Deal')
  const deal = await createDeal(request, name, {
    organization_id: org.id,
    contact_id: contact.id,
    stage: 'proposal',
    value_cents: 1200000,
    close_date: '2030-03-15',
  })
  await page.goto(`/deals/${deal.id}`)
  await expect(page).toHaveTitle(`${name} - Accountable`)
  const fact = (label: string) => page.locator('.fact').filter({ hasText: label })
  await expect(fact('Stage')).toContainText('Proposal')
  await expect(fact('Value')).toContainText('$12,000')
  await expect(fact('Probability')).toContainText('50%')
  await expect(fact('Expected revenue')).toContainText('$6,000')
  await expect(fact('Close date')).toContainText('15 Mar 2030')
  await expect(fact('Organization').getByRole('link', { name: org.name })).toHaveAttribute(
    'href',
    `/organizations/${org.id}`,
  )
  await expect(fact('Main contact').getByRole('link', { name: contact.name })).toHaveAttribute(
    'href',
    `/contacts/${contact.id}`,
  )
})

test('a late deal on its page shows Late', async ({ page, request }) => {
  const deal = await createDeal(request, uniq('Late Page Deal'), { close_date: localDate(-3) })
  await page.goto(`/deals/${deal.id}`)
  await expect(page.locator('.fact').filter({ hasText: 'Close date' })).toContainText('Late')
})

test('View all in Deals on the Won column lists only Won deals and survives a refresh', async ({
  page,
  request,
}) => {
  const won = await createDeal(request, uniq('Closed Won Deal'), { stage: 'won' })
  await createDeal(request, uniq('Closed Lost Deal'), { stage: 'lost' })
  await page.goto('/pipeline')
  await page
    .locator('section.col[data-stage="won"]')
    .getByRole('link', { name: 'View all in Deals' })
    .click()
  await expect(page).toHaveURL(/\/deals\?stage=won&sort=close_date&dir=desc/)
  await expect(page.getByRole('button', { name: 'Won', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const { total } = await get<Paged<Deal>>(request, '/deals?stage=won')
  const check = async () => {
    await expect(page.locator('.tbl-foot .num')).toHaveText(rangeText(1, total))
    await expect(row(page, won.name)).toHaveCount(1)
    await expect(
      page.locator('tbody tr .chip', { hasText: /^(New|Qualified|Proposal|Negotiation|Lost)$/ }),
    ).toHaveCount(0)
  }
  await check()
  await page.reload()
  await expect(page).toHaveURL(/stage=won/)
  await check()
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await expect(page).not.toHaveURL(/stage=/)
})
