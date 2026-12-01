import { test, expect } from './support/fixtures'

const routes: [string, string][] = [
  ['/', 'Dashboard'],
  ['/organizations', 'Organizations'],
  ['/contacts', 'Contacts'],
  ['/deals', 'Deals'],
  ['/pipeline', 'Pipeline'],
]

// Record pages are titled with the record's own name.
for (const kind of ['organizations', 'contacts', 'deals']) {
  test(`record route /${kind}/1 shows the record's name`, async ({ page, request }) => {
    const { name } = (await (await request.get(`/api/${kind}/1`)).json()) as { name: string }
    await page.goto(`/${kind}/1`)
    await expect(page).toHaveTitle(`${name} - Accountable`)
    await expect(page.locator('h1')).toHaveText(name)
    await page.reload()
    await expect(page).toHaveTitle(`${name} - Accountable`)
    await expect(page.locator('h1')).toHaveText(name)
  })
}

const sections = ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline']

for (const [route, title] of routes) {
  test(`route ${route} shows ${title}`, async ({ page }) => {
    await page.goto(route)
    await expect(page).toHaveTitle(`${title} - Accountable`)
    await expect(page.locator('h1')).toHaveText(title)
    await page.reload()
    await expect(page).toHaveTitle(`${title} - Accountable`)
    await expect(page.locator('h1')).toHaveText(title)
  })
}

test('top bar and bundled fonts', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Accountable', exact: true })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const s of sections) await expect(nav.getByRole('link', { name: s })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    return [
      document.fonts.check('600 28px "Instrument Sans"'),
      document.fonts.check('400 20px "Instrument Serif"'),
    ]
  })
  expect(fonts).toEqual([true, true])
})

for (const width of [1440, 1024, 390]) {
  test(`no sideways scroll at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    )
    expect(fits).toBe(true)
  })
}

test('labels hide to icons below 900', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 800 })
  await page.goto('/')
  const box = await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Deals' })
    .boundingBox()
  expect(box!.width).toBeLessThanOrEqual(44)
})

test('menu button replaces nav at 390', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden()
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('menuitem')).toHaveCount(5)
})
