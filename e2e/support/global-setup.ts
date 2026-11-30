import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { buildFrontend, startApp } from './app'

export default async function globalSetup() {
  await buildFrontend()
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'accountable-e2e-'))
  const db = path.join(dir, 'e2e.db')
  process.env.ACCOUNTABLE_E2E_DB = db
  const app = await startApp({ apiPort: 8101, webPort: 5174, db })
  return async () => {
    await app.stop()
    await fs.rm(dir, { recursive: true, force: true })
  }
}
