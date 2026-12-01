import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { ListOf, Timeline } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import { startApp } from './support/app'

type App = Awaited<ReturnType<typeof startApp>>
const API = 'http://127.0.0.1:8102/api'
const ports = { apiPort: 8102, webPort: 5175 }

test.describe.configure({ mode: 'serial' })

let dir: string
let db: string
let app: App | null = null

test.beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'accountable-persist-'))
  db = path.join(dir, 'persist.db')
  app = await startApp({ ...ports, db })
})

test.afterAll(async () => {
  await app?.stop()
  await fs.rm(dir, { recursive: true, force: true })
})

const names = {
  org: 'Persist Org',
  renamed: 'Persist Org Renamed',
  contact: 'Persist Contact',
  deal: 'Persist Deal',
  doomed: 'Persist Doomed Deal',
  note: 'Persist note text',
}

async function list<K extends 'organizations' | 'contacts' | 'deals'>(
  request: import('@playwright/test').APIRequestContext,
  kind: K,
  q: string,
) {
  return (await (
    await request.get(`${API}/${kind}?q=${encodeURIComponent(q)}`)
  ).json()) as ListOf[K]
}

/** Everything the test made, as it should be after the edit and the delete. */
async function expectAll(request: import('@playwright/test').APIRequestContext) {
  const orgs = await list(request, 'organizations', 'Persist Org')
  expect(orgs.items.map((o) => o.name)).toEqual([names.renamed])
  const contacts = await list(request, 'contacts', names.contact)
  expect(contacts.items).toHaveLength(1)
  expect(contacts.items[0].status).toBe('customer')
  expect(contacts.items[0].organization_id).toBe(orgs.items[0].id)
  const deals = await list(request, 'deals', 'Persist')
  expect(deals.items.map((d) => d.name)).toEqual([names.deal])
  const timeline = (await (
    await request.get(`${API}/contacts/${contacts.items[0].id}/timeline`)
  ).json()) as Timeline
  expect(timeline.items.map((a) => a.description)).toEqual([names.note])
}

test('create, edit and delete, and everything is there after a reload', async ({
  page,
  request,
}) => {
  const url = app!.url
  await page.goto(`${url}/organizations`)
  await page.getByRole('button', { name: 'Add organization' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill(names.org)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Organization saved')).toBeVisible()

  await page.goto(`${url}/contacts`)
  await page.getByRole('button', { name: 'Add contact' }).click()
  const contactDialog = page.getByRole('dialog', { name: 'Add contact' })
  await contactDialog.getByLabel('Name').fill(names.contact)
  await contactDialog.getByLabel('Status').selectOption({ label: 'Customer' })
  await contactDialog.getByLabel('Organization').click()
  await page.getByRole('option', { name: names.org }).click()
  await contactDialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Contact saved')).toBeVisible()

  for (const deal of [names.deal, names.doomed]) {
    await page.goto(`${url}/deals`)
    await page.getByRole('button', { name: 'Add deal' }).click()
    await page.getByRole('dialog').getByLabel('Name').fill(deal)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Deal saved').first()).toBeVisible()
  }

  const contact = (await list(request, 'contacts', names.contact)).items[0]
  await page.goto(`${url}/contacts/${contact.id}`)
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.getByLabel('Description').fill(names.note)
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(page.getByText('Activity logged')).toBeVisible()
  await page.waitForLoadState('networkidle') // the contact page's linked-deals request must end before the next page.goto aborts it

  // Edit one.
  await page.goto(`${url}/organizations?q=${encodeURIComponent(names.org)}`)
  await page.getByRole('button', { name: `Edit ${names.org}` }).click()
  await page.getByRole('dialog').getByLabel('Name').fill(names.renamed)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Organization saved').first()).toBeVisible()

  // Delete one.
  await page.goto(`${url}/deals?q=${encodeURIComponent(names.doomed)}`)
  await page.getByRole('button', { name: `Delete ${names.doomed}` }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(`${names.doomed} deleted`)).toBeVisible()

  await expectAll(request)
  await page.goto(`${url}/organizations?q=Persist`)
  await expect(page.getByRole('row').filter({ hasText: names.renamed })).toHaveCount(1)
  await page.reload()
  await expect(page.getByRole('row').filter({ hasText: names.renamed })).toHaveCount(1)
  await page.goto(`${url}/contacts/${contact.id}`)
  await expect(page.getByRole('link', { name: names.renamed })).toBeVisible()
  await page.waitForLoadState('networkidle') // the page's other requests must end before a reload aborts them
  await page.reload()
  await expect(page.locator('.tl-item').filter({ hasText: names.note })).toBeVisible()
  await expect(page.getByRole('link', { name: names.renamed })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.goto(`${url}/deals?q=Persist`)
  await expect(page.getByRole('row').filter({ hasText: names.deal })).toHaveCount(1)
  await page.reload()
  await expect(page.getByRole('row').filter({ hasText: names.deal })).toHaveCount(1)
  await expect(page.getByRole('row').filter({ hasText: names.doomed })).toHaveCount(0)
})

test('everything is still there after the app is stopped and started again', async ({
  page,
  request,
}) => {
  await app!.stop()
  app = await startApp({ ...ports, db })
  await expectAll(request)
  await page.goto(`${app.url}/organizations?q=Persist`)
  await expect(page.getByRole('row').filter({ hasText: names.renamed })).toHaveCount(1)
  await page.goto(`${app.url}/deals?q=Persist`)
  await expect(page.getByRole('row').filter({ hasText: names.deal })).toHaveCount(1)
})
