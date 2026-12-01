import type { Page } from '@playwright/test'
import type { ContactPage, Deal } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import { createContact, createDeal, createOrg, get, rangeText, uniq } from './support/api'

const search = (page: Page, q: string) => page.getByRole('searchbox', { name: 'Search' }).fill(q)
const row = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name })
const filter = (page: Page) => page.getByRole('group', { name: 'Status' })

test('add contacts at each status', async ({ page }) => {
  await page.goto('/contacts')
  for (const status of ['Lead', 'Qualified', 'Customer']) {
    const name = uniq(`Add ${status}`)
    await page.getByRole('button', { name: 'Add contact' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add contact' })
    await dialog.getByLabel('Name').fill(name)
    await dialog.getByLabel('Status').selectOption({ label: status })
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Contact saved').first()).toBeVisible()
    await expect(dialog).toBeHidden()
    await search(page, name)
    await expect(row(page, name)).toHaveCount(1)
    await expect(row(page, name)).toContainText(status)
    await expect(row(page, name)).toContainText('No organization')
  }
})

test('search, sort and paging live in the address', async ({ page, request }) => {
  const a = uniq('Findable Contact')
  await createContact(request, a)
  await createContact(request, uniq('Other Contact'))
  await page.goto('/contacts')
  await search(page, a)
  await expect(page).toHaveURL(/q=Findable/)
  await expect(row(page, a)).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page).not.toHaveURL(/q=/)

  const { total } = await get<ContactPage>(request, '/contacts')
  expect(total).toBeGreaterThan(50)
  const foot = page.locator('.tbl-foot .num')
  await expect(foot).toHaveText(rangeText(1, total))
  await page.getByRole('button', { name: 'Name' }).click()
  await expect(page).toHaveURL(/dir=desc/)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(foot).toHaveText(rangeText(2, total))
  await page.reload()
  await expect(page).toHaveURL(/page=2/)
  await expect(foot).toHaveText(rangeText(2, total))
  await page.goBack()
  await expect(foot).toHaveText(rangeText(1, total))
  await expect(page).toHaveURL(/dir=desc/)
})

test('the status filter shows counts and filters rows', async ({ page, request }) => {
  await createContact(request, uniq('Filter Lead'), { status: 'lead' })
  await createContact(request, uniq('Filter Customer'), { status: 'customer' })
  const { status_counts: counts } = await get<ContactPage>(request, '/contacts')
  await page.goto('/contacts')
  const group = filter(page)
  await expect(group.getByRole('button')).toHaveText([
    `All${counts.all}`,
    `Lead${counts.lead}`,
    `Qualified${counts.qualified}`,
    `Customer${counts.customer}`,
  ])
  await expect(group.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true')

  await group.getByRole('button', { name: /^Customer/ }).click()
  await expect(page).toHaveURL(/status=customer/)
  await expect(group.getByRole('button', { name: /^Customer/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.tbl-foot .num')).toHaveText(
    new RegExp(` of ${counts.customer}$|^${counts.customer} of`),
  )
  const rows = page.locator('.tbl tbody tr')
  await expect(rows.first()).toContainText('Customer')
  await expect(rows.filter({ hasNotText: 'Customer' })).toHaveCount(0)

  await page.reload()
  await expect(group.getByRole('button', { name: /^Customer/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await group.getByRole('button', { name: /^All/ }).click()
  await expect(page).not.toHaveURL(/status=/)
})

test('edit a contact from its row', async ({ page, request }) => {
  const name = uniq('Edit Contact')
  await createContact(request, name)
  await page.goto('/contacts')
  await search(page, name)
  await page.getByRole('button', { name: `Edit ${name}` }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit contact' })
  await dialog.getByLabel('Job title').fill('Head of Tests')
  await dialog.getByLabel('Email').fill('edit@example.com')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Contact saved')).toBeVisible()
  await expect(row(page, name)).toContainText('Head of Tests')
  await expect(row(page, name).getByRole('link', { name: 'edit@example.com' })).toHaveAttribute(
    'href',
    'mailto:edit@example.com',
  )
})

test('delete a contact names what happens to its deals', async ({ page, request }) => {
  const name = uniq('Doomed Contact')
  const contact = await createContact(request, name)
  const deal = await createDeal(request, uniq('Kept Deal'), { contact_id: contact.id })
  await page.goto('/contacts')
  await search(page, name)
  await page.getByRole('button', { name: `Delete ${name}` }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('Its 1 deal will stay, with no main contact.')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(`${name} deleted`)).toBeVisible()
  await expect(row(page, name)).toHaveCount(0)
  expect((await get<Deal>(request, `/deals/${deal.id}`)).contact_id).toBeNull()
})

test('the contact page shows its organization and its deals', async ({ page, request }) => {
  const org = await createOrg(request, uniq('Contact Page Org'))
  const contact = await createContact(request, uniq('Page Contact'), {
    organization_id: org.id,
    email: 'page@example.com',
    job_title: 'CTO',
    status: 'qualified',
  })
  const deal = await createDeal(request, uniq('Page Deal'), {
    contact_id: contact.id,
    organization_id: org.id,
  })
  await page.goto(`/contacts/${contact.id}`)
  await expect(page).toHaveTitle(`${contact.name} - Accountable`)
  await expect(page.getByRole('link', { name: org.name })).toBeVisible()
  await expect(page.getByRole('link', { name: 'page@example.com' })).toHaveAttribute(
    'href',
    'mailto:page@example.com',
  )
  await expect(
    page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: deal.name }),
  ).toBeVisible()
  await page.getByRole('link', { name: org.name }).click()
  await expect(page).toHaveURL(`/organizations/${org.id}`)
})

test('a contact without an organization says so on its page and adds a deal', async ({
  page,
  request,
}) => {
  const contact = await createContact(request, uniq('Lone Contact'))
  await page.goto(`/contacts/${contact.id}`)
  await expect(page.locator('.fact').filter({ hasText: 'Organization' })).toContainText(
    'No organization',
  )
  const dealName = uniq('From Contact Deal')
  const deals = page.getByRole('region', { name: 'Deals' })
  await expect(deals).toContainText('No deals yet')
  await deals.getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add deal' })
  await expect(dialog.getByLabel('Main contact')).toHaveValue(contact.name)
  await dialog.getByLabel('Name').fill(dealName)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(deals.getByRole('link', { name: dealName })).toBeVisible()
})
