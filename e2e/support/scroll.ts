import type { Locator, Page } from '@playwright/test'

/**
 * Scrolls the page down a screen at a time until `card` is drawn (a long column only draws the cards near
 * the screen), then puts it in the middle of the screen. Scrolls back to the top first, so it finds cards above too.
 */
export async function scrollToCard(page: Page, card: Locator) {
  await page.evaluate(() => window.scrollTo(0, 0))
  for (let step = 0; step < 500 && (await card.count()) === 0; step++) {
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          window.scrollBy(0, window.innerHeight)
          // Two frames: the first lets the scroll event reach the column, the second paints the cards it draws.
          requestAnimationFrame(() => requestAnimationFrame(() => done()))
        }),
    )
  }
  await card.evaluate((el) => el.scrollIntoView({ block: 'center' }))
}
