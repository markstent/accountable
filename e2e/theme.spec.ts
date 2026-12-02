import type { Locator, Page } from '@playwright/test'
import type { Page as Paged } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import { createContact, get, uniq } from './support/api'

const KEY = 'accountable-theme'
const LIGHT_BG = 'rgb(240, 244, 245)'
const DARK_BG = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const DARK_TIP = 'rgb(24, 53, 63)'
// Sea Mist #CDD8DB, which the grid and the axis ticks wash out to 8% and 65%.
const SEA_MIST = [205, 216, 219]

const toggle = (page: Page) => page.locator('.theme-toggle')
const theme = (page: Page) => page.locator('html').getAttribute('data-theme')
const css = (el: Locator, prop: string) =>
  el.first().evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), prop)
const bodyBg = (page: Page) => css(page.locator('body'), 'background-color')

/** Reads "rgb(...)", "rgba(...)" or "color(srgb ...)" as [r, g, b, alpha], channels 0 to 255. */
function channels(color: string): number[] {
  const nums = (color.match(/-?[\d.]+(?=[\s,/)])/g) ?? []).map(Number)
  const scale = color.startsWith('color(') ? 255 : 1
  const [r, g, b, a = 1] = nums
  return [r * scale, g * scale, b * scale, a]
}

function expectColor(actual: string, rgb: number[], alpha: number) {
  const [r, g, b, a] = channels(actual)
  expect([r, g, b]).toEqual(rgb.map((v) => expect.closeTo(v, -0.5)))
  expect(a).toBeCloseTo(alpha, 2)
}

async function goDark(page: Page, route = '/') {
  await page.goto(route)
  await toggle(page).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
}

async function expectDark(page: Page, surface?: Locator) {
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(await bodyBg(page)).toBe(DARK_BG)
  if (surface) expect(await css(surface, 'background-color')).toBe(BLACK)
}

test('a fresh browser opens in light mode', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/)
  expect(await bodyBg(page)).toBe(LIGHT_BG)
  await expect(toggle(page)).toHaveAccessibleName('Switch to dark mode')
})

test('the toggle switches to dark at once and the choice survives reloads', async ({ page }) => {
  await page.goto('/')
  await toggle(page).click()
  expect(await theme(page)).toBe('dark')
  expect(await bodyBg(page)).toBe(DARK_BG)
  expect(await css(page.locator('.panel'), 'background-color')).toBe(BLACK)
  expect(await css(page.locator('.top'), 'background-color')).toBe(BLACK)
  await expect(toggle(page)).toHaveAccessibleName('Switch to light mode')

  await page.reload()
  await expectDark(page, page.locator('.top'))

  await toggle(page).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/)
  expect(await bodyBg(page)).toBe(LIGHT_BG)
  await page.reload()
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/)
  expect(await bodyBg(page)).toBe(LIGHT_BG)
})

test.describe('with the app script blocked', () => {
  // Aborting the bundle is the point: the browser logs it as a failed request.
  test.use({ allowedErrors: [/requestfailed: .*\/assets\/.*\.js|Failed to load resource/] })

  test('a stored dark choice is applied before the app runs', async ({ page }) => {
    await page.route('**/assets/*.js', (route) => route.abort())
    await page.addInitScript((key) => localStorage.setItem(key, 'dark'), KEY)
    await page.goto('/')
    await expect(page.locator('#root > *')).toHaveCount(0)
    await expectDark(page)
  })
})

test('in dark mode every section and every kind of record page loads dark', async ({
  page,
  request,
}) => {
  const id = async (kind: string) =>
    (await get<Paged<{ id: number }>>(request, `/${kind}?page_size=1`)).items[0].id
  const records = await Promise.all(
    ['organizations', 'contacts', 'deals'].map(async (k) => `/${k}/${await id(k)}`),
  )
  await goDark(page)
  for (const route of ['/', '/organizations', '/contacts', '/deals', ...records]) {
    await page.goto(route)
    await expect(page.locator('h1')).toBeVisible()
    await expectDark(page, page.locator('.panel'))
  }
  await page.goto('/pipeline')
  await expect(page.locator('section.col').first()).toBeVisible()
  await expectDark(page, page.locator('a.card:not(.overlay)'))
})

test('in dark mode the dialogs, toast and phone menu are black', async ({ page, request }) => {
  const name = uniq('Dark Toast')
  const contact = await createContact(request, name)
  await goDark(page, '/contacts')

  await page.getByRole('button', { name: 'Add contact' }).click()
  const add = page.getByRole('dialog', { name: 'Add contact' })
  await expect(add).toBeVisible()
  expect(await css(add, 'background-color')).toBe(BLACK)
  await page.keyboard.press('Escape')
  await expect(add).toHaveCount(0)

  await page.goto(`/contacts/${contact.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const confirm = page.getByRole('alertdialog')
  await expect(confirm).toBeVisible()
  expect(await css(confirm, 'background-color')).toBe(BLACK)
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(confirm).toHaveCount(0)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await confirm.getByRole('button', { name: 'Delete' }).click()
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: `${name} deleted` })
  await expect(toast).toBeVisible()
  expect(await css(toast, 'background-color')).toBe(BLACK)

  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Menu' }).click()
  const menu = page.locator('.dd')
  await expect(menu).toBeVisible()
  expect(await css(menu, 'background-color')).toBe(BLACK)
})

test('the dashboard chart grid, axes and tooltip use the dark tokens', async ({ page }) => {
  await page.goto('/')
  const revenue = page.locator('section[aria-labelledby="revenue-title"]')
  const grid = revenue.locator('.recharts-cartesian-grid line')
  const tick = revenue.locator('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value')
  await expect(tick.first()).toBeVisible()
  const light = { grid: await css(grid, 'stroke'), tick: await css(tick, 'fill') }

  await toggle(page).click()
  const dark = { grid: await css(grid, 'stroke'), tick: await css(tick, 'fill') }
  expectColor(dark.grid, SEA_MIST, 0.08)
  expectColor(dark.tick, SEA_MIST, 0.65)
  expect(dark.grid).not.toBe(light.grid)
  expect(dark.tick).not.toBe(light.tick)

  await revenue.locator('.recharts-area-dot').last().hover()
  const tip = page.locator('.chart-tip')
  await expect(tip).toBeVisible()
  expect(await css(tip, 'background-color')).toBe(DARK_TIP)
})

test('the toggle works by keyboard and keeps focus', async ({ page }) => {
  await page.goto('/')
  await toggle(page).focus()
  for (const [key, expected] of [
    ['Enter', 'dark'],
    ['Space', null],
    ['Enter', 'dark'],
    ['Space', null],
  ] as const) {
    await page.keyboard.press(key)
    expect(await theme(page)).toBe(expected)
    await expect(toggle(page)).toBeFocused()
  }
})

test.describe('with local storage blocked', () => {
  test('the app opens in light mode and the toggle still switches it', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('blocked', 'SecurityError')
        },
      })
    })
    await page.goto('/')
    await expect(page.locator('h1')).toBeVisible()
    expect(await theme(page)).toBeNull()
    expect(await bodyBg(page)).toBe(LIGHT_BG)
    await toggle(page).click()
    expect(await theme(page)).toBe('dark')
    expect(await bodyBg(page)).toBe(DARK_BG)
  })
})
