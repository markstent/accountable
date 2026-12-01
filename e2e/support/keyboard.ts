import type { Page } from '@playwright/test'

/**
 * Call once a keyboard drag has been lifted and announced. dnd-kit starts listening for the arrow keys
 * in a setTimeout(0) after the lift, and Chrome runs a key press before a waiting timer, so a key sent
 * straight after the announcement can be dropped. A timer queued now runs after dnd-kit's.
 */
export const dragListening = (page: Page) =>
  page.evaluate(() => new Promise<void>((r) => setTimeout(r)))
