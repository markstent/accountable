import type {
  Contact,
  ContactPage,
  Deal,
  Organization,
  Page as Paged,
} from '../frontend/src/lib/api'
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

const search = (page: import('@playwright/test').Page, q: string) =>
  page.getByRole('searchbox', { name: 'Search' }).fill(q)
const row = (page: import('@playwright/test').Page, name: string) =>
  page.getByRole('row').filter({ hasText: name })

test('add an organization with only a name', async ({ page }) => {
  const name = uniq('Add Org')
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Organization saved')).toBeVisible()
  await search(page, name)
  await expect(row(page, name)).toHaveCount(1)
})

test('search narrows as you type and lives in the address', async ({ page, request }) => {
  const a = uniq('Searchable Alpha')
  const b = uniq('Searchable Beta')
  await createOrg(request, a)
  await createOrg(request, b)
  await page.goto('/organizations')
  await search(page, 'Searchable')
  await expect(page).toHaveURL(/q=Searchable/)
  await expect(row(page, a)).toHaveCount(1)
  await expect(row(page, b)).toHaveCount(1)
  await search(page, a)
  await expect(row(page, a)).toHaveCount(1)
  await expect(row(page, b)).toHaveCount(0)
  await search(page, `${a} nothing`)
  await expect(
    page.getByRole('heading', { name: `No organizations match "${a} nothing"` }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Clear search', exact: true }).first().click()
  await expect(page).not.toHaveURL(/q=/)
})

test('sort by clicking the Name heading', async ({ page, request }) => {
  await page.goto('/organizations')
  const name = page.getByRole('columnheader', { name: 'Name' })
  await expect(name).toHaveAttribute('aria-sort', 'ascending')
  const first = () => page.getByRole('row').nth(1).getByRole('link').first()
  await page.getByRole('button', { name: 'Name' }).click()
  await expect(page).toHaveURL(/dir=desc/)
  await expect(name).toHaveAttribute('aria-sort', 'descending')
  const desc = await get<Paged<Organization>>(request, '/organizations?sort=name&dir=desc')
  await expect(first()).toHaveText(desc.items[0].name)
  await page.getByRole('button', { name: 'Name' }).click()
  await expect(name).toHaveAttribute('aria-sort', 'ascending')
  const asc = await get<Paged<Organization>>(request, '/organizations?sort=name&dir=asc')
  await expect(first()).toHaveText(asc.items[0].name)
})

test('paging keeps search, sort and page through refresh and Back', async ({ page, request }) => {
  const prefix = uniq('Paged Org')
  for (let i = 0; i < 30; i++) await createOrg(request, `${prefix} ${String(i).padStart(2, '0')}`)
  const { total } = await get<Paged<Organization>>(request, '/organizations')
  expect(total).toBeGreaterThan(50)
  await page.goto('/organizations')
  const foot = page.locator('.tbl-foot .num')
  await expect(foot).toHaveText(rangeText(1, total))
  await page.getByRole('button', { name: 'Name' }).click()
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(foot).toHaveText(rangeText(2, total))
  await page.reload()
  await expect(page).toHaveURL(/dir=desc.*page=2|page=2.*dir=desc/)
  await expect(foot).toHaveText(rangeText(2, total))
  await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await page.goBack()
  await expect(page).not.toHaveURL(/page=2/)
  await expect(page).toHaveURL(/dir=desc/)
  await expect(foot).toHaveText(rangeText(1, total))
})

test('edit an organization from its row', async ({ page, request }) => {
  const name = uniq('Edit Org')
  const renamed = `${name} renamed`
  await createOrg(request, name)
  await page.goto('/organizations')
  await search(page, name)
  await page.getByRole('button', { name: `Edit ${name}` }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit organization' })
  await dialog.getByLabel('Name').fill(renamed)
  await dialog.getByLabel('Industry').fill('Testing')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Organization saved')).toBeVisible()
  await search(page, renamed)
  await expect(row(page, renamed)).toContainText('Testing')
})

test('delete names what stays, and the linked records stay without an organization', async ({
  page,
  request,
}) => {
  const name = uniq('Doomed Org')
  const org = await createOrg(request, name)
  const contact = await createContact(request, uniq('Orphan Contact'), { organization_id: org.id })
  const deal = await createDeal(request, uniq('Orphan Deal'), { organization_id: org.id })
  await page.goto('/organizations')
  await search(page, name)
  await page.getByRole('button', { name: `Delete ${name}` }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText(`Delete ${name}?`)
  await expect(dialog).toContainText('Its 1 contact and 1 deal will stay, with no organization.')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(`${name} deleted`)).toBeVisible()
  await expect(row(page, name)).toHaveCount(0)
  expect((await get<Contact>(request, `/contacts/${contact.id}`)).organization_id).toBeNull()
  expect((await get<Deal>(request, `/deals/${deal.id}`)).organization_id).toBeNull()
})

test('the organization page lists its contacts and deals and adds a contact', async ({
  page,
  request,
}) => {
  const name = uniq('Linked Org')
  const org = await createOrg(request, name, {
    website: 'https://www.linked.example/',
    industry: 'Testing',
  })
  const contact = await createContact(request, uniq('Linked Contact'), { organization_id: org.id })
  const deal = await createDeal(request, uniq('Linked Deal'), { organization_id: org.id })
  await page.goto(`/organizations/${org.id}`)
  await expect(page).toHaveTitle(`${name} - Accountable`)
  await expect(page.getByRole('link', { name: 'linked.example' })).toHaveAttribute(
    'target',
    '_blank',
  )
  const contacts = page.getByRole('region', { name: 'Contacts' })
  const deals = page.getByRole('region', { name: 'Deals' })
  await expect(contacts.getByRole('link', { name: contact.name })).toBeVisible()
  await expect(deals.getByRole('link', { name: deal.name })).toBeVisible()

  const added = uniq('Added Contact')
  await contacts.getByRole('button', { name: 'Add contact' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add contact' })
  await expect(dialog.getByLabel('Organization')).toHaveValue(name)
  await dialog.getByLabel('Name').fill(added)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(contacts.getByRole('link', { name: added })).toBeVisible()
  const saved = await get<ContactPage>(request, `/contacts?q=${encodeURIComponent(added)}`)
  expect(saved.items[0].organization_id).toBe(org.id)
})

test('deleting from the record page returns to the table', async ({ page, request }) => {
  const name = uniq('Page Delete Org')
  const org = await createOrg(request, name)
  await page.goto(`/organizations/${org.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL(/\/organizations$/)
  expect((await request.get(`/api/organizations/${org.id}`)).status()).toBe(404)
})

// The browser logs the 404 itself, and the page retries once.
test.describe('missing record', () => {
  test.use({ allowedErrors: [/404/] })
  test('a missing record says so', async ({ page }) => {
    await page.goto('/organizations/999999')
    await expect(page).toHaveTitle('Organization not found - Accountable')
    await expect(
      page.getByRole('heading', { name: "This organization doesn't exist or was deleted" }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Back to Organizations' }).click()
    await expect(page).toHaveURL(/\/organizations$/)
  })
})

test('the organization page keeps a long website on one line and lines up its linked lists', async ({
  page,
  request,
}) => {
  const org = await createOrg(request, uniq('Layout Org'), {
    website: 'https://www.bluebirdhealthnetworkassociates.com',
    industry: 'Health',
    notes: 'A note, so the Notes fact takes a full row.',
  })
  for (const [name, job] of [
    ['Ann A', 'IT Director'],
    ['Bo B', 'Program Manager'],
    ['Cy C', 'Data Lead'],
  ]) {
    await createContact(request, uniq(name), { organization_id: org.id, job_title: job })
  }
  await createDeal(request, uniq('Short'), {
    organization_id: org.id,
    stage: 'new',
    value_cents: 100_00,
    close_date: localDate(30),
  })
  await createDeal(request, uniq('A much longer deal name'), {
    organization_id: org.id,
    stage: 'negotiation',
    value_cents: 12_345_00,
    close_date: localDate(60),
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/organizations/${org.id}`)

  const site = page.locator('.fact').filter({ hasText: 'Website' }).locator('dd')
  await expect(site).toBeVisible()
  // One line of 14px text is about 18px tall.
  expect((await site.boundingBox())!.height, 'the website wraps').toBeLessThan(26)

  const lefts = (sel: string) =>
    page
      .locator(sel)
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)))
  const jobs = await lefts('.lrow:not(.deal) .t2')
  expect(jobs).toHaveLength(3)
  expect(new Set(jobs).size, 'job titles start at different x').toBe(1)
  for (const col of [2, 4]) {
    const xs = await lefts(`.lrow.deal > :nth-child(${col})`)
    expect(xs).toHaveLength(2)
    expect(new Set(xs).size, `deal column ${col} is ragged`).toBe(1)
  }
})
