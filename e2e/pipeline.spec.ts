import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { APIRequestContext, Locator, Page } from '@playwright/test'
import type { Deal, Page as Paged, Pipeline } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import { startApp } from './support/app'
import { createDeal, get, localDate, uniq } from './support/api'
import { dragListening } from './support/keyboard'
import { scrollToCard } from './support/scroll'

const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const
const LABELS = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`
const shown = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}
const column = (page: Page, stage: string) => page.locator(`section.col[data-stage="${stage}"]`)
const card = (page: Page, name: string) => page.locator('a.card:not(.overlay)', { hasText: name })
const names = (col: Locator) => col.locator('a.card .dn').allTextContents()
// Order as seen on screen: while a card is held, dnd-kit slides cards with transforms, not DOM moves.
const shownNames = (col: Locator) =>
  col.locator('a.card').evaluateAll((cards) =>
    cards
      .map((c) => ({
        top: c.getBoundingClientRect().top,
        name: c.querySelector('.dn')!.textContent,
      }))
      .sort((a, b) => a.top - b.top)
      .map((c) => c.name),
  )
const pipeline = (request: APIRequestContext) => get<Pipeline>(request, '/pipeline')
const apiNames = async (request: APIRequestContext, stage: string) =>
  (await pipeline(request)).columns.find((c) => c.stage === stage)!.deals.map((d) => d.name)
const pipelineColumns = async (request: APIRequestContext, api: string) =>
  ((await (await request.get(`${api}/pipeline`)).json()) as Pipeline).columns
const money = (n: number) => n * 100

/** What the drawn cards of a column should be: an unbroken run of the API's list, in the same order. */
const runOf = (drawn: string[], all: string[]) => {
  const at = all.indexOf(drawn[0])
  return at < 0 ? [] : all.slice(at, at + drawn.length)
}
/** Waits until the cards drawn in `col` are an unbroken run of the API's list, and returns them. */
const drawnRun = async (col: Locator, list: () => Promise<string[]>) => {
  await expect
    .poll(async () => {
      const drawn = await names(col)
      const expected = runOf(drawn, await list())
      return drawn.length > 0 && drawn.join('|') === expected.join('|')
        ? 'a run'
        : { drawn, expected }
    })
    .toBe('a run')
  return names(col)
}

/** Lifts a card with the mouse (past the 5px drag threshold), moves to the point and drops. */
const refetched = (page: Page) =>
  page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/pipeline' && r.request().method() === 'GET',
  )

/** Waits until the browser has painted twice, so the last pointer move has reached the screen. */
const painted = (page: Page) =>
  page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  )

/** Returns the order of `watch`'s cards as shown on screen just before letting go, when given a column. */
async function drag(
  page: Page,
  from: Locator,
  point: () => Promise<{ x: number; y: number }>,
  wait = true,
  watch?: Locator,
) {
  // A new drag can't start while the last drop is still animating into place, so wait for it to settle,
  // then hover(), which also waits until the card has stopped moving, and lift from its middle.
  await expect(page.locator('a.card.overlay')).toHaveCount(0)
  await from.hover()
  const box = (await from.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.down()
  await page.mouse.move(x + 8, y + 8, { steps: 3 })
  // As a person would: see the card lift, move to the target, see the gap open, then let go.
  // On a busy machine, letting go sooner can drop before dnd-kit has measured where the pointer is.
  await expect(page.locator('a.card.overlay')).toBeVisible()
  const to = await point()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await painted(page)
  // The cards slide into place with a CSS transition; reading mid-slide can see two cards swapped.
  if (watch) {
    await expect
      .poll(() => watch.evaluate((el) => el.getAnimations({ subtree: true }).length))
      .toBe(0)
  }
  const shown = watch ? await shownNames(watch) : []
  const refreshed = wait ? refetched(page) : null
  await page.mouse.up()
  // The save ends with a refetch; leaving the page before it ends would abort it.
  await refreshed
  return shown
}
/** The upper part of a card, which drops the dragged card above it. */
const above = (target: Locator) => async () => {
  const b = (await target.boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + 4 }
}
/** The middle of a card: inside a column the dragged card takes that card's place. */
const onto = (target: Locator) => async () => {
  const b = (await target.boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
/** Near the top of a column's cards, where a person drops into a column however long it is. */
const into = (col: Locator) => async () => {
  const b = (await col.locator('.cards').boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + Math.min(b.height / 2, 40) }
}

test('six columns in order with name, count, total and expected, and the open totals', async ({
  page,
  request,
}) => {
  await page.goto('/pipeline')
  const api = await pipeline(request)
  await expect(page.locator('section.col')).toHaveCount(6)
  for (const [i, c] of api.columns.entries()) {
    const col = page.locator('section.col').nth(i)
    await expect(col).toHaveAttribute('data-stage', STAGES[i])
    await expect(col.locator('.cn')).toContainText(LABELS[i])
    await expect(col.locator('.cc')).toHaveText(String(c.count))
    await expect(col.locator('.cv')).toHaveText(usd(c.total_cents))
    if (c.deals.length > 0) await drawnRun(col, () => Promise.resolve(c.deals.map((d) => d.name)))
    if (i < 4) await expect(col.locator('.ce')).toHaveText(`Expected ${usd(c.expected_cents)}`)
    else {
      await expect(col.locator('.cn')).toContainText('90 days')
      await expect(col.locator('.ce')).toHaveText('Closed in the last 90 days')
      await expect(col.getByRole('link', { name: 'View all in Deals' })).toHaveAttribute(
        'href',
        `/deals?stage=${STAGES[i]}&sort=close_date&dir=desc`,
      )
    }
  }
  await expect(page.locator('.stat').nth(0)).toHaveText(`Open pipeline${usd(api.open_total_cents)}`)
  await expect(page.locator('.stat').nth(1)).toHaveText(
    `Expected revenue${usd(api.open_expected_cents)}`,
  )
})

test('dragging Proposal to Negotiation updates at once, then everywhere', async ({
  page,
  request,
}) => {
  const name = uniq('Drag Proposal')
  const deal = await createDeal(request, name, {
    stage: 'proposal',
    value_cents: money(10000),
    close_date: localDate(30),
  })
  await page.goto('/pipeline')
  const before = await pipeline(request)
  const open = before.open_total_cents
  const exp = before.open_expected_cents
  const neg = before.columns[3]
  const prop = before.columns[2]

  let release!: () => void
  const gate = new Promise<void>((r) => (release = r))
  await page.route('**/api/deals/*/move', async (route) => {
    await gate
    await route.continue()
  })
  await drag(page, card(page, name), above(card(page, neg.deals[0].name)), false)
  // Before the server answers: the card, both columns and the open totals have changed.
  await expect(column(page, 'negotiation').locator('a.card').first()).toContainText(name)
  await expect(column(page, 'negotiation').locator('.cv')).toHaveText(
    usd(neg.total_cents + money(10000)),
  )
  await expect(column(page, 'proposal').locator('.cv')).toHaveText(
    usd(prop.total_cents - money(10000)),
  )
  await expect(column(page, 'negotiation').locator('.cc')).toHaveText(String(neg.count + 1))
  await expect(card(page, name).locator('.chip')).toHaveText('Negotiation')
  // Open pipeline is unchanged by a move between open columns; expected revenue rises by 10000 * (75% - 50%).
  await expect(page.locator('.stat').nth(0)).toHaveText(`Open pipeline${usd(open)}`)
  await expect(page.locator('.stat').nth(1)).toHaveText(`Expected revenue${usd(exp + money(2500))}`)
  const refreshed = refetched(page)
  release()
  await refreshed

  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByText('75%')).toBeVisible()
  await expect(page.getByText('Moved from Proposal to Negotiation')).toBeVisible()
  await page.goto(`/deals?q=${encodeURIComponent(name)}`)
  const row = page.getByRole('row').filter({ hasText: name })
  await expect(row).toContainText('Negotiation')
  await expect(row).toContainText('75%')
})

test('holding a card over another column opens a gap there, and Escape puts it back', async ({
  page,
  request,
}) => {
  const name = uniq('Hover Gap')
  await createDeal(request, name, { stage: 'proposal', value_cents: money(100) })
  await page.goto('/pipeline')
  const before = await pipeline(request)
  const neg = column(page, 'negotiation')
  const target = card(page, before.columns[3].deals[1].name)
  const box = (await card(page, name).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 8, box.y + box.height / 2 + 8, { steps: 3 })
  const to = await onto(target)()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  // Before the drop: the faded placeholder sits in Negotiation at the hovered place, and Proposal closed up.
  await expect.poll(async () => (await names(neg)).indexOf(name)).toBe(1)
  await expect(neg.locator('a.card.dragging')).toContainText(name)
  await expect(
    column(page, 'proposal').locator('a.card:not(.overlay)').filter({ hasText: name }),
  ).toHaveCount(0)
  // Totals only change on drop.
  await expect(neg.locator('.cv')).toHaveText(usd(before.columns[3].total_cents))
  await expect(neg.locator('.cc')).toHaveText(String(before.columns[3].count))
  await page.keyboard.press('Escape')
  await expect(column(page, 'proposal').locator('a.card:not(.overlay)').first()).toContainText(name)
  await expect(neg.locator('a.card:not(.overlay)').filter({ hasText: name })).toHaveCount(0)
  await page.mouse.up()
  expect((await pipeline(request)).columns[2].deals[0].name).toBe(name)
})

test('a card dropped in its own column stays where it was dropped, after a refresh too', async ({
  page,
  request,
}) => {
  const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((s) => uniq(`Order ${s}`))
  for (const n of [d, c, b, a]) await createDeal(request, n, { stage: 'lost' }) // top to bottom: a b c d, above whatever else is in Lost
  await page.goto('/pipeline')
  const col = column(page, 'lost')
  const ours = (list: string[]) => list.filter((n) => [a, b, c, d].includes(n))
  const order = async () => ours(await names(col))
  await expect.poll(order).toEqual([a, b, c, d])

  // Aimed at the middle of b, the gap may open just before or just after it; wherever it showed is where d must land.
  const gap = ours(await drag(page, card(page, d), onto(card(page, b)), true, col))
  expect([
    [a, d, b, c],
    [a, b, d, c],
  ]).toContainEqual(gap)
  await expect.poll(order).toEqual(gap)
  await expect.poll(() => apiNames(request, 'lost').then(ours)).toEqual(gap)

  await drag(page, card(page, c), above(card(page, a))) // top
  await expect.poll(order).toEqual([c, ...gap.filter((n) => n !== c)])
  await expect.poll(() => apiNames(request, 'lost').then((n) => n[0])).toEqual(c)

  // Aimed at the column's real last card, which may not be drawn until the page is scrolled down to it.
  const last = (await apiNames(request, 'lost')).at(-1)!
  await drag(page, card(page, c), async () => {
    await scrollToCard(page, card(page, last))
    return onto(card(page, last))()
  }) // bottom
  await expect.poll(async () => (await names(col)).at(-1)).toBe(c)
  await expect.poll(() => apiNames(request, 'lost').then((n) => n.at(-1))).toBe(c)

  await page.reload()
  await scrollToCard(page, card(page, c))
  await drawnRun(col, () => apiNames(request, 'lost'))
  expect((await names(col)).at(-1)).toBe(c)
})

test('dragging to Won sets today as the close date and 100%', async ({ page, request }) => {
  const name = uniq('Drag Won')
  const deal = await createDeal(request, name, {
    stage: 'negotiation',
    value_cents: money(1000),
    close_date: localDate(20),
  })
  await page.goto('/pipeline')
  await drag(page, card(page, name), into(column(page, 'won')))
  await expect(column(page, 'won').locator('a.card').filter({ hasText: name })).toBeVisible()
  await expect(card(page, name).locator('.d')).toHaveText(shown(localDate()))
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByText('100%')).toBeVisible()
  await expect(page.getByText(shown(localDate()))).toBeVisible()
  await expect(page.getByText('Moved from Negotiation to Won')).toBeVisible()
})

test('a card can be moved with the keyboard alone', async ({ page, request }) => {
  const name = uniq('Keyboard Move')
  await createDeal(request, name, { stage: 'new' })
  await page.goto('/pipeline')
  const said = (text: string) => expect(page.locator('[aria-live]').first()).toHaveText(text)
  await card(page, name).focus()
  await page.keyboard.press('Space')
  await said(`${name} is over New, position 1`)
  await dragListening(page)
  await page.keyboard.press('ArrowRight')
  await said(`${name} is over Qualified, position 1`)
  await page.keyboard.press('ArrowDown')
  await said(`${name} is over Qualified, position 2`)
  const refreshed = refetched(page)
  await page.keyboard.press('Space')
  await refreshed
  await said(`${name} moved to Qualified, position 2`)
  await expect(column(page, 'qualified').locator('a.card').filter({ hasText: name })).toBeVisible()
  await expect(card(page, name)).toBeFocused()
  await expect
    .poll(
      async () =>
        (await get<Paged<Deal>>(request, `/deals?q=${encodeURIComponent(name)}`)).items[0].stage,
    )
    .toBe('qualified')
  await page.reload()
  await expect(column(page, 'qualified').locator('a.card').filter({ hasText: name })).toBeVisible()
})

test('the plus on Qualified opens Add deal with Qualified set, and the new card goes on top', async ({
  page,
}) => {
  const name = uniq('Plus Deal')
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal to Qualified' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add deal' })
  await expect(dialog.getByLabel('Stage')).toHaveValue('qualified')
  await dialog.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(column(page, 'qualified').locator('a.card').first()).toContainText(name)
})

test('a late card shows Late and the date in Raspberry', async ({ page, request }) => {
  const name = uniq('Late Card')
  await createDeal(request, name, { stage: 'new', close_date: localDate(-5) })
  await page.goto('/pipeline')
  await expect(card(page, name).locator('.late')).toHaveText('Late')
  await expect(card(page, name).locator('.d')).toHaveClass(/lt/)
  await expect(card(page, name).locator('.d')).toHaveCSS('color', 'rgb(200, 36, 77)')
  const fine = uniq('Not Late')
  await createDeal(request, fine, { stage: 'new', close_date: localDate(5) })
  await page.reload()
  await expect(card(page, fine).locator('.late')).toHaveCount(0)
})

test.describe('with the backend refusing the move', () => {
  test.use({ allowedErrors: [/api\/deals\/\d+\/move|Failed to load resource/] })
  test('the card springs back and a toast says so', async ({ page, request }) => {
    const name = uniq('Spring Back')
    await createDeal(request, name, { stage: 'proposal', value_cents: money(500) })
    await page.goto('/pipeline')
    const before = await pipeline(request)
    await page.route('**/api/deals/*/move', (r) => r.abort())
    await drag(page, card(page, name), above(card(page, before.columns[3].deals[0].name)))
    await expect(
      page.getByText("The move wasn't saved. Check that Accountable is still running."),
    ).toBeVisible()
    await expect(column(page, 'proposal').locator('a.card').first()).toContainText(name)
    await expect(
      column(page, 'negotiation').locator('a.card').filter({ hasText: name }),
    ).toHaveCount(0)
    await expect(column(page, 'negotiation').locator('.cv')).toHaveText(
      usd(before.columns[3].total_cents),
    )
    await expect(page.locator('.stat').nth(0)).toHaveText(
      `Open pipeline${usd(before.open_total_cents)}`,
    )
    expect((await apiNames(request, 'proposal'))[0]).toBe(name)
  })
})

test('the page never scrolls sideways, and the board does below 1280', async ({ page }) => {
  for (const [width, height] of [
    [1440, 900],
    [1024, 800],
    [390, 800],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto('/pipeline')
    await expect(page.locator('section.col')).toHaveCount(6)
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(wide, `page scrolls sideways at ${width}`).toBe(false)
    const board = await page.locator('.board').evaluate((b) => b.scrollWidth > b.clientWidth)
    expect(board, `board scroll at ${width}`).toBe(width < 1280)
    // The scroll area ends at the page gutter (24px below 900, 32px from there), not at the screen edge.
    const right = await page
      .locator('.board')
      .evaluate((b) => document.documentElement.clientWidth - b.getBoundingClientRect().right)
    expect(right, `board right edge at ${width}`).toBe(width < 900 ? 24 : 32)
  }
})

test.describe('a long column, on its own app copy', () => {
  test.describe.configure({ mode: 'serial' })
  let dir: string
  let app: Awaited<ReturnType<typeof startApp>>
  test.beforeAll(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'accountable-long-'))
    app = await startApp({ apiPort: 8104, webPort: 5177, db: path.join(dir, 'long.db') })
  })
  test.afterAll(async () => {
    await app?.stop()
    await fs.rm(dir, { recursive: true, force: true })
  })

  test('dropping into the middle of 120 cards', async ({ page, request }) => {
    test.setTimeout(120_000)
    const api = 'http://127.0.0.1:8104/api'
    const post = async (data: object) => {
      const r = await request.post(`${api}/deals`, { data })
      expect(r.status()).toBe(201)
      return (await r.json()) as Deal
    }
    for (let i = 1; i <= 120; i++)
      await post({
        name: `Long ${String(i).padStart(3, '0')}`,
        stage: 'qualified',
        value_cents: 10000,
      })
    const mover = await post({ name: 'Long Mover', stage: 'new', value_cents: 20000 })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${app.url}/pipeline`)
    const col = column(page, 'qualified')
    const total = (await pipelineColumns(request, api))[1].deals.length
    await expect(col.locator('a.card').first()).toBeVisible()
    expect(await col.locator('a.card').count()).toBeLessThan(total)

    // Lift the card, scroll the page down to the middle of the long column, drop it just above "Long 060".
    const moverCard = card(page, 'Long Mover')
    const box = (await moverCard.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 10, { steps: 3 })
    const target = card(page, 'Long 060')
    await scrollToCard(page, target)
    const b = (await target.boundingBox())!
    await page.mouse.move(b.x + b.width / 2, b.y + 4, { steps: 10 })
    // The gap the user sees just before letting go is where the card must land, exactly.
    await expect(col.locator('a.card').filter({ hasText: 'Long Mover' })).toHaveCount(1)
    // The cards slide into place with a CSS transition; reading mid-slide can see two cards swapped.
    await expect
      .poll(() => col.evaluate((el) => el.getAnimations({ subtree: true }).length))
      .toBe(0)
    const shown = await shownNames(col)
    await page.mouse.up()

    const landed = () =>
      pipelineColumns(request, api).then((cols) => cols[1].deals.map((d) => d.name))
    await expect.poll(async () => (await landed()).includes('Long Mover')).toBe(true)
    const list = await landed()
    expect(shown).toEqual(runOf(shown, list))
    expect(Math.abs(list.indexOf('Long Mover') - list.indexOf('Long 060'))).toBeLessThanOrEqual(2)
    expect(list.indexOf('Long Mover')).toBeGreaterThan(50)
    await drawnRun(col, landed)
    const final = (await pipelineColumns(request, api))[1]
    expect(final.deals.length).toBe(total + 1)
    expect(final.deals.find((d) => d.id === mover.id)!.stage).toBe('qualified')
    await expect(col.locator('.cc')).toHaveText(String(final.count))
    await expect(col.locator('.cv')).toHaveText(usd(final.total_cents))
  })
})
