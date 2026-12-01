import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Organization, Page as Paged } from '../frontend/src/lib/api'
import { test, expect } from './support/fixtures'
import { startApp } from './support/app'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const API = 'http://127.0.0.1:8103/api'

test.describe.configure({ mode: 'serial' })

let dir: string
let db: string
let app: Awaited<ReturnType<typeof startApp>>

test.beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'accountable-seed-'))
  db = path.join(dir, 'seed.db')
  app = await startApp({ apiPort: 8103, webPort: 5176, db })
})

test.afterAll(async () => {
  await app?.stop()
  await fs.rm(dir, { recursive: true, force: true })
})

/** What `npm run seed -- <args>` runs, with no shell, against the copy's database. */
function runSeed(args: string[], stdin?: string): Promise<{ code: number | null; out: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn('uv', ['run', 'python', '-m', 'app.seed', ...args], {
      cwd: root,
      env: { ...process.env, ACCOUNTABLE_DB: db },
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('error', reject)
    p.on('exit', (code) => resolve({ code, out }))
    p.stdin.end(stdin ?? '')
  })
}

const orgs = async (request: import('@playwright/test').APIRequestContext, q = '') =>
  (await (
    await request.get(`${API}/organizations?q=${encodeURIComponent(q)}`)
  ).json()) as Paged<Organization>

test('the reset asks first, and brings back the sample data with --yes', async ({
  page,
  request,
}) => {
  expect((await orgs(request)).total).toBe(25)
  const name = 'Seed Test Org'
  const added = await request.post(`${API}/organizations`, { data: { name } })
  expect(added.status()).toBe(201)
  expect((await orgs(request)).total).toBe(26)

  // Answering anything but "yes" stops with the data untouched.
  const refused = await runSeed([], 'no\n')
  expect(refused.code, refused.out).toBe(1)
  expect(refused.out).toContain('Nothing changed.')
  expect((await orgs(request, name)).total).toBe(1)
  expect((await orgs(request)).total).toBe(26)

  await page.goto(`${app.url}/organizations?q=${encodeURIComponent(name)}`)
  await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(1)

  const reset = await runSeed(['--yes'])
  expect(reset.code, reset.out).toBe(0)

  await page.reload()
  await expect(
    page.getByRole('heading', { name: `No organizations match "${name}"` }),
  ).toBeVisible()
  expect((await orgs(request, name)).total).toBe(0)
  expect((await orgs(request)).total).toBe(25)
  await page.goto(`${app.url}/organizations`)
  await expect(page.locator('.tbl-foot .num')).toHaveText('1-25 of 25')
})
