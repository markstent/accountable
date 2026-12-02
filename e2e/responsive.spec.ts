import type { Page as Paged } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import { get } from './support/api'

const WIDTHS = [360, 390, 768, 1024, 1440, 2560]

for (const mode of ['light', 'dark'] as const) {
  test(`every route fits every width and the top bar adapts in ${mode} mode`, async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000)
    if (mode === 'dark')
      await page.addInitScript(() => localStorage.setItem('accountable-theme', 'dark'))
    const id = async (kind: string) =>
      (await get<Paged<{ id: number }>>(request, `/${kind}?page_size=1`)).items[0].id
    const routes = [
      '/',
      '/organizations',
      '/contacts',
      '/deals',
      '/pipeline',
      `/organizations/${await id('organizations')}`,
      `/contacts/${await id('contacts')}`,
      `/deals/${await id('deals')}`,
    ]

    for (const route of routes) {
      for (const width of WIDTHS) {
        const at = `${route} at ${width}px`
        await page.setViewportSize({ width, height: 900 })
        await page.goto(route)
        await expect(page.locator('h1')).toBeVisible()
        await expect(page.locator('.skel, [aria-busy="true"]')).toHaveCount(0)
        await page.waitForLoadState('networkidle')

        const doc = await page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
        }))
        expect(doc.scroll, `${at}: the page scrolls sideways`).toBeLessThanOrEqual(doc.client)

        // Top bar: labels from 900 up, icons only below, a menu button below 600.
        const labels = await page
          .locator('.nav .lb')
          .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))
        for (const w of labels) {
          if (width >= 600)
            expect(w > 1, `${at}: labels ${w > 1 ? 'shown' : 'hidden'}`).toBe(width >= 900)
        }
        await expect(page.locator('.nav'), at).toBeVisible({ visible: width >= 600 })
        await expect(page.getByRole('button', { name: 'Menu' }), at).toBeVisible({
          visible: width < 600,
        })
        const bar = await page
          .locator('.top')
          .evaluate((el) => ({ over: el.scrollWidth - el.clientWidth }))
        expect(bar.over, `${at}: the top bar overflows`).toBeLessThanOrEqual(0)
        await expect(page.locator('.theme-toggle'), `${at}: the toggle is hidden`).toBeVisible()
        if (width >= 600) {
          const gap = await page.evaluate(
            () =>
              document.querySelector('.nav')!.getBoundingClientRect().left -
              document.querySelector('.brand')!.getBoundingClientRect().right,
          )
          expect(gap, `${at}: the nav has left the brand`).toBeLessThanOrEqual(32)
        }
        if (mode === 'dark')
          await expect(page.locator('html'), at).toHaveAttribute('data-theme', 'dark')

        // The board and the tables scroll inside their own panels.
        if (route === '/pipeline') {
          const board = await page
            .locator('.board')
            .evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
          if (width < 1280)
            expect(board.scroll, `${at}: the board doesn't scroll on its own`).toBeGreaterThan(
              board.client,
            )
          else expect(board.scroll, at).toBeLessThanOrEqual(board.client)
        }
        if (['/organizations', '/contacts', '/deals'].includes(route)) {
          const overflow = await page
            .locator('.tbl-scroll')
            .evaluate((el) => getComputedStyle(el).overflowX)
          expect(overflow, `${at}: the table has no scroll area`).toBe('auto')
        }
      }
    }
  })
}

test('on a phone the Deals stage filter is one row that scrolls sideways to Lost', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/deals')
  const seg = page.getByRole('group', { name: 'Stage' })
  const tops = await seg
    .getByRole('button')
    .evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)))
  expect(new Set(tops).size).toBe(1)
  await seg.getByRole('button', { name: 'Lost' }).click()
  await expect(page).toHaveURL(/stage=lost/)
})
