import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type { Pipeline } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import { startApp } from './support/app'
import { dragListening } from './support/keyboard'
import { scrollToCard } from './support/scroll'

type App = Awaited<ReturnType<typeof startApp>>
const LIMIT = 1000
const backend = path.resolve(import.meta.dirname, '..', 'backend')
const timings: [number, string][] = []

let dir: string
let app: App | null = null

// Timings on a busy machine can spike once; a real slowdown fails every try, so up to two retries.
test.describe.configure({ mode: 'serial', retries: 2 })
// Trace snapshots of a 5,000-record DOM cost hundreds of ms per action and would be counted as app time.
test.use({ trace: 'off' })

test.beforeAll(async () => {
  test.setTimeout(180_000)
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'accountable-perf-'))
  const db = path.join(dir, 'perf.db')
  await promisify(execFile)('uv', ['run', 'python', 'tests/bigdata.py', db], { cwd: backend })
  app = await startApp({ apiPort: 8106, webPort: 5179, db })
})

test.afterAll(async () => {
  await app?.stop()
  await fs.rm(dir, { recursive: true, force: true })
  console.log(
    'Slowest:\n' +
      timings
        .sort((a, b) => b[0] - a[0])
        .slice(0, 5)
        .map(([ms, label]) => `${Math.round(ms)} ms  ${label}`)
        .join('\n'),
  )
})

async function within(label: string, action: () => Promise<unknown>) {
  const start = performance.now()
  await action()
  const took = performance.now() - start
  timings.push([took, label])
  expect(took, `${label} took ${Math.round(took)} ms`).toBeLessThan(LIMIT)
}

type Page = import('@playwright/test').Page
const FOOT = '.tbl-foot .num'
const FIRST = 'tbody tr:first-child a'
const foot = (page: Page) => page.locator(FOOT)

/** Waits until the text of `selector` is no longer `was`, checking every frame (expect() backs off to 1 s). */
const changes = (page: Page, selector: string, was: string) =>
  page.waitForFunction(([s, w]) => document.querySelector(s)?.textContent !== w, [selector, was], {
    timeout: 5000,
  })

const screens: [
  string,
  string,
  (p: import('@playwright/test').Page) => import('@playwright/test').Locator,
][] = [
  ['dashboard', '/', (p) => p.locator('.row3 .panel').last()],
  ['organizations', '/organizations', (p) => foot(p).filter({ hasText: 'of 5,000' })],
  ['contacts', '/contacts', (p) => foot(p).filter({ hasText: 'of 5,000' })],
  ['deals', '/deals', (p) => foot(p).filter({ hasText: 'of 5,000' })],
  ['organization page', '/organizations/1', (p) => p.locator('.tl-item').first()],
  ['contact page', '/contacts/1', (p) => p.locator('.tl-item').first()],
  ['deal page', '/deals/1', (p) => p.locator('.tl-item').first()],
  ['pipeline', '/pipeline', (p) => p.locator('a.card').first()],
]

const DRAWN = 40
const NEW_CARDS = 'section.col[data-stage="new"] a.card'

test('a long pipeline column draws only the cards near the screen but counts them all', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${app!.url}/pipeline`)
  const col = page.locator('section.col[data-stage="new"]')
  await col.locator('a.card').first().waitFor()
  expect(Number((await col.locator('.cc').textContent())!.replace(/,/g, ''))).toBeGreaterThan(200)
  await page.waitForTimeout(500)
  expect(await col.locator('a.card').count()).toBeLessThanOrEqual(DRAWN)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(500)
  expect(await col.locator('a.card').count()).toBeLessThanOrEqual(DRAWN)
})

test('a long column draws the cards at the depth the page is scrolled to', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${app!.url}/pipeline`)
  const cards = page.locator(NEW_CARDS)
  await cards.first().waitFor()
  const first = await cards.first().getAttribute('href')
  for (const depth of [0.25, 0.5, 1, 0.1]) {
    await page.evaluate(
      (d) => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * d),
      depth,
    )
    await expect.poll(async () => (await cards.first().getAttribute('href')) !== first).toBe(true)
    await page.waitForTimeout(300)
    expect(await cards.count(), `cards drawn at depth ${depth}`).toBeLessThanOrEqual(DRAWN)
  }
})

test('scrolling away keeps a focused card drawn and focused', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${app!.url}/pipeline`)
  const cards = page.locator(NEW_CARDS)
  await cards.first().waitFor()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2))
  await expect
    .poll(async () => (await cards.first().getAttribute('href')) !== '/deals/1')
    .toBe(true)
  const focused = cards.nth(10)
  await focused.focus()
  const href = await focused.getAttribute('href')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(300)
  await expect(page.locator(`${NEW_CARDS}[href="${href}"]`)).toBeFocused()
})

for (const [name, route, ready] of screens) {
  test(`${name} loads with its data in under a second`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await within(`open ${name}`, async () => {
      await page.goto(`${app!.url}${route}`, { waitUntil: 'commit' })
      await ready(page).waitFor({ timeout: 5000 })
    })
  })
}

for (const [name, route, search] of [
  ['organizations', '/organizations', '0042'],
  ['contacts', '/contacts', 'person42'],
  ['deals', '/deals', 'Deal 0042'],
] as const) {
  test(`${name} search and sort update in under a second`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${app!.url}${route}`)
    await expect(foot(page)).toContainText('of 5,000')
    const before = await foot(page).textContent()
    await within(`search ${name}`, async () => {
      await page.getByRole('searchbox', { name: 'Search' }).fill(search)
      await changes(page, FOOT, before!)
    })
    await page.getByRole('button', { name: 'Clear search', exact: true }).first().click()
    await expect(foot(page)).toHaveText(before!)

    const top = await page.locator(FIRST).first().textContent()
    await within(`sort ${name}`, async () => {
      await page.getByRole('button', { name: 'Name' }).click()
      await changes(page, FIRST, top!)
    })
    const sorted = await page.locator(FIRST).first().textContent()
    await within(`sort ${name} again`, async () => {
      await page.getByRole('button', { name: 'Name' }).click()
      await changes(page, FIRST, sorted!)
    })
  })
}

test.describe('dragging on a long column', () => {
  const api = () => 'http://127.0.0.1:8106/api'
  const newColumn = async (request: import('@playwright/test').APIRequestContext) =>
    ((await (await request.get(`${api()}/pipeline`)).json()) as Pipeline).columns[0].deals

  test('stays smooth and can drop past the first 200 cards', async ({ page, request }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${app!.url}/pipeline`)
    const col = page.locator('section.col[data-stage="new"]')
    const cards = col.locator('a.card')
    await cards.first().waitFor()
    const before = await newColumn(request)
    const target = before[300].name
    const mover = page.locator('section.col[data-stage="qualified"] a.card').first()
    const moverName = (await mover.locator('.dn').textContent())!
    const box = (await mover.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 10, { steps: 3 })
    const card = col.locator('a.card', { hasText: target })
    await scrollToCard(page, card)
    const b = (await card.boundingBox())!
    // Watched inside the page, so the wait itself does not add polling work to the drag.
    const landed = page.evaluate(
      () =>
        new Promise<void>((res) => {
          const mo = new MutationObserver(() => {
            if (document.querySelector('section[data-stage="new"] a.card.dragging')) {
              mo.disconnect()
              res()
            }
          })
          mo.observe(document.body, { subtree: true, childList: true })
        }),
    )
    await within('drag over long column', async () => {
      await page.mouse.move(b.x + b.width / 2, b.y + 4, { steps: 10 })
      await landed
    })
    await page.mouse.up()
    await expect
      .poll(async () => (await newColumn(request)).findIndex((d) => d.name === moverName), {
        timeout: 10_000,
      })
      .toBeGreaterThan(250)
    const after = await newColumn(request)
    expect(
      Math.abs(
        after.findIndex((d) => d.name === moverName) - after.findIndex((d) => d.name === target),
      ),
    ).toBeLessThanOrEqual(2)
  })

  test('a keyboard drag can move a card past the first 200', async ({ page, request }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${app!.url}/pipeline`)
    const col = page.locator('section.col[data-stage="new"]')
    await col.locator('a.card').first().waitFor()
    const before = await newColumn(request)
    const name = before[195].name
    const c = col.locator('a.card', { hasText: name })
    await scrollToCard(page, c)
    await c.focus()
    await page.keyboard.press('Space')
    await expect(page.locator('[aria-live]').first()).toHaveText(
      `${name} is over New, position 196`,
    )
    await dragListening(page)
    // Each step waits for the announced position, so a step never lands before the cards under it are drawn.
    for (let i = 1; i <= 10; i++) {
      await page.keyboard.press('ArrowDown')
      await expect(page.locator('[aria-live]').first()).toHaveText(
        `${name} is over New, position ${196 + i}`,
      )
    }
    await page.keyboard.press('Space')
    await expect
      .poll(async () => (await newColumn(request)).findIndex((d) => d.name === name), {
        timeout: 10_000,
      })
      .toBeGreaterThanOrEqual(200)
    // The card stays drawn where it was dropped, and keeps focus there.
    await expect(col.locator(`a.card[href="/deals/${before[195].id}"]`)).toBeFocused()
  })
})
