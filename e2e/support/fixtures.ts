import { test as base, expect } from '@playwright/test'

export const test = base.extend<{ allowedErrors: RegExp[] }>({
  allowedErrors: [[], { option: true }],
  page: async ({ page, allowedErrors }, use) => {
    const errors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()}`)
    })
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
    page.on('requestfailed', (r) =>
      errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText ?? ''}`),
    )
    await use(page)
    expect(errors.filter((e) => !allowedErrors.some((re) => re.test(e)))).toEqual([])
  },
})

export { expect }
