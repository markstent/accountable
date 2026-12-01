import type { Page } from '@playwright/test'
import type { Timeline } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import {
  createContact,
  createDeal,
  createOrg,
  get,
  localDate,
  logActivity,
  uniq,
} from './support/api'

const entry = (page: Page, text: string) => page.locator('.tl-item').filter({ hasText: text })

async function log(
  page: Page,
  type: 'Note' | 'Call' | 'Email',
  description: string,
  followUp?: string,
) {
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.getByRole('button', { name: type, exact: true }).click()
  await form.getByLabel('Description').fill(description)
  if (followUp) await form.getByLabel('Follow-up date').fill(followUp)
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(page.getByText('Activity logged').first()).toBeVisible()
  await expect(form.getByLabel('Description')).toHaveValue('')
}

for (const kind of ['contacts', 'deals'] as const) {
  test(`log a note, a call and an email with follow-ups on a ${kind.slice(0, -1)}`, async ({
    page,
    request,
  }) => {
    const record =
      kind === 'contacts'
        ? await createContact(request, uniq('Log Contact'))
        : await createDeal(request, uniq('Log Deal'))
    await page.goto(`/${kind}/${record.id}`)
    await expect(page.getByText('Nothing logged yet')).toBeVisible()

    const form = page.getByRole('form', { name: 'Log activity' })
    await expect(form.getByRole('button', { name: 'Note', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(form.getByLabel('When')).toHaveValue(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/)

    // An empty description is refused under the field.
    await form.getByRole('button', { name: 'Log activity' }).click()
    await expect(form.getByText('Enter a description')).toBeVisible()

    await log(page, 'Note', 'First note', localDate(1))
    await log(page, 'Call', 'Second call', localDate(0))
    await log(page, 'Email', 'Third email', localDate(-2))

    const items = page.locator('.tl-item')
    await expect(items).toHaveCount(3)
    await expect(items.nth(0)).toContainText('Third email')
    await expect(items.nth(1)).toContainText('Second call')
    await expect(items.nth(2)).toContainText('First note')
    await expect(page.locator('.tl-day')).toHaveText(['Today'])
    await expect(entry(page, 'First note')).toContainText('Follow up Tomorrow')
    await expect(entry(page, 'Second call')).toContainText('Follow up Today')
    await expect(entry(page, 'Third email')).toContainText('Overdue')
    await expect(entry(page, 'Third email').locator('.tl-fu')).toHaveCSS(
      'color',
      'rgb(200, 36, 77)',
    )

    const saved = await get<Timeline>(request, `/${kind}/${record.id}/timeline`)
    expect(saved.items.map((a) => [a.type, a.description])).toEqual([
      ['email', 'Third email'],
      ['call', 'Second call'],
      ['note', 'First note'],
    ])
    expect(saved.items[0].follow_up_date).toBe(localDate(-2))
  })
}

test("a deal's activity shows on its contact's and organization's timelines", async ({
  page,
  request,
}) => {
  const org = await createOrg(request, uniq('Origin Org'))
  const contact = await createContact(request, uniq('Origin Contact'), { organization_id: org.id })
  const deal = await createDeal(request, uniq('Origin Deal'), {
    organization_id: org.id,
    contact_id: contact.id,
  })
  await logActivity(request, 'deals', deal.id, 'Deal note')
  await logActivity(request, 'contacts', contact.id, 'Contact note')

  await page.goto(`/deals/${deal.id}`)
  await expect(entry(page, 'Deal note')).toBeVisible()
  await expect(entry(page, 'Deal note').getByRole('link')).toHaveCount(0)
  await expect(entry(page, 'Contact note')).toHaveCount(0)

  await page.goto(`/contacts/${contact.id}`)
  await expect(entry(page, 'Deal note').getByRole('link', { name: deal.name })).toHaveAttribute(
    'href',
    `/deals/${deal.id}`,
  )
  await expect(entry(page, 'Contact note')).toBeVisible()
  await expect(entry(page, 'Contact note').getByRole('link')).toHaveCount(0)

  await page.goto(`/organizations/${org.id}`)
  await expect(entry(page, 'Deal note')).toContainText(`on ${deal.name}`)
  await expect(
    entry(page, 'Contact note').getByRole('link', { name: contact.name }),
  ).toHaveAttribute('href', `/contacts/${contact.id}`)
  // An organization has no log form of its own.
  await expect(page.getByRole('form', { name: 'Log activity' })).toHaveCount(0)
})

test('changing the stage in the edit form adds a stage change', async ({ page, request }) => {
  const deal = await createDeal(request, uniq('Stage Change Deal'))
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await dialog.getByLabel('Stage').selectOption({ label: 'Qualified' })
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  const moved = entry(page, 'Moved from New to Qualified')
  await expect(moved).toBeVisible()
  await expect(moved.getByRole('button')).toHaveCount(0)
  await expect(page.locator('.fact').filter({ hasText: 'Stage' })).toContainText('Qualified')
})

test('edit an activity', async ({ page, request }) => {
  const contact = await createContact(request, uniq('Edit Activity Contact'))
  await logActivity(request, 'contacts', contact.id, 'Original text')
  await page.goto(`/contacts/${contact.id}`)
  await entry(page, 'Original text').getByRole('button', { name: 'Edit note' }).click()
  const form = page.getByRole('form', { name: 'Edit activity' })
  await expect(form.getByLabel('Description')).toHaveValue('Original text')
  await form.getByRole('button', { name: 'Call', exact: true }).click()
  await form.getByLabel('Description').fill('Changed text')
  await form.getByLabel('Follow-up date').fill(localDate(3))
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Activity saved')).toBeVisible()
  await expect(entry(page, 'Changed text')).toBeVisible()
  await expect(entry(page, 'Changed text')).toContainText('Follow up')
  await expect(page.getByText('Original text')).toHaveCount(0)
  const saved = await get<Timeline>(request, `/contacts/${contact.id}/timeline`)
  expect(saved.items[0]).toMatchObject({
    type: 'call',
    description: 'Changed text',
    follow_up_date: localDate(3),
  })

  // Cancel leaves it alone.
  await entry(page, 'Changed text').getByRole('button', { name: 'Edit call' }).click()
  await page
    .getByRole('form', { name: 'Edit activity' })
    .getByLabel('Description')
    .fill('Not saved')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(entry(page, 'Changed text')).toBeVisible()
})

test('delete an activity', async ({ page, request }) => {
  const deal = await createDeal(request, uniq('Delete Activity Deal'))
  await logActivity(request, 'deals', deal.id, 'Delete me')
  await page.goto(`/deals/${deal.id}`)
  await entry(page, 'Delete me').getByRole('button', { name: 'Delete note' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('Delete this activity?')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(entry(page, 'Delete me')).toBeVisible()
  await entry(page, 'Delete me').getByRole('button', { name: 'Delete note' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Activity deleted')).toBeVisible()
  await expect(page.getByText('Nothing logged yet')).toBeVisible()
  expect((await get<Timeline>(request, `/deals/${deal.id}/timeline`)).total).toBe(0)
})

test('mark a follow-up done and not done', async ({ page, request }) => {
  const contact = await createContact(request, uniq('Done Contact'))
  const activity = await logActivity(request, 'contacts', contact.id, 'Chase them', {
    follow_up_date: localDate(-1),
  })
  await page.goto(`/contacts/${contact.id}`)
  const item = entry(page, 'Chase them')
  const done = item.getByRole('checkbox', { name: 'Done' })
  await expect(item).toContainText('Overdue')
  await expect(done).not.toBeChecked()
  await done.click()
  await expect(done).toBeChecked()
  await expect(item).not.toContainText('Overdue')
  await expect
    .poll(
      async () => (await get<Timeline>(request, `/contacts/${contact.id}/timeline`)).items[0].done,
    )
    .toBe(true)
  await page.reload()
  await expect(entry(page, 'Chase them').getByRole('checkbox', { name: 'Done' })).toBeChecked()
  await entry(page, 'Chase them').getByRole('checkbox', { name: 'Done' }).click()
  await expect(entry(page, 'Chase them')).toContainText('Overdue')
  await expect
    .poll(
      async () => (await get<Timeline>(request, `/contacts/${contact.id}/timeline`)).items[0].done,
    )
    .toBe(false)
  expect(activity.done).toBe(false)
})

test('Show more loads older entries', async ({ page, request }) => {
  const contact = await createContact(request, uniq('Many Notes Contact'))
  for (let i = 0; i < 52; i++) {
    await logActivity(request, 'contacts', contact.id, `Note ${String(i).padStart(2, '0')}`, {
      occurred_at: `2026-01-01T10:${String(i).padStart(2, '0')}:00`,
    })
  }
  await page.goto(`/contacts/${contact.id}`)
  await expect(page.locator('.tl-item')).toHaveCount(50)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.locator('.tl-item')).toHaveCount(52)
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0)
  await expect(page.locator('.tl-day')).toHaveText(['1 Jan 2026'])
})
