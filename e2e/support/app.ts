import { spawn, type ChildProcess } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const frontend = path.join(root, 'frontend')
const defaultDb = path.join(root, 'backend', 'data', 'accountable.db')
const viteBin = path.join(
  path.dirname(createRequire(path.join(frontend, 'package.json')).resolve('vite/package.json')),
  'bin',
  'vite.js',
)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function exited(p: ChildProcess) {
  return p.exitCode !== null || p.signalCode !== null
}

export async function buildFrontend(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const p = spawn(process.execPath, [viteBin, 'build'], { cwd: frontend, stdio: 'inherit' })
    p.on('error', reject)
    p.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`vite build exited with ${code}`)),
    )
  })
}

async function killTree(p: ChildProcess) {
  if (exited(p) || !p.pid) return
  const done = new Promise<void>((r) => p.once('exit', () => r()))
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    p.kill('SIGTERM')
    const timer = setTimeout(() => p.kill('SIGKILL'), 5000)
    await done
    clearTimeout(timer)
    return
  }
  await done
}

async function waitFor(url: string, stderr: () => string) {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).status === 200) return
    } catch {
      // not up yet
    }
    await sleep(200)
  }
  throw new Error(`Timed out waiting for ${url}\n${stderr()}`)
}

export async function startApp(opts: {
  apiPort: number
  webPort: number
  db: string
}): Promise<{ stop(): Promise<void>; url: string }> {
  if (path.resolve(opts.db) === defaultDb) {
    throw new Error('Refusing to run tests against the real database')
  }
  let errors = ''
  const collect = (p: ChildProcess) => p.stderr?.on('data', (d) => (errors += d))

  const api = spawn(
    'uv',
    ['run', 'uvicorn', 'app.main:create_app', '--factory', '--port', String(opts.apiPort)],
    {
      cwd: root,
      env: { ...process.env, ACCOUNTABLE_DB: opts.db },
      stdio: ['ignore', 'ignore', 'pipe'],
    },
  )
  const web = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(opts.webPort), '--strictPort', '--bypass-lock'],
    {
      cwd: frontend,
      env: { ...process.env, ACCOUNTABLE_API_PORT: String(opts.apiPort) },
      stdio: ['ignore', 'ignore', 'pipe'],
    },
  )
  collect(api)
  collect(web)

  const stop = async () => {
    await Promise.all([killTree(api), killTree(web)])
  }
  try {
    await waitFor(`http://127.0.0.1:${opts.apiPort}/api/health`, () => errors)
    await waitFor(`http://localhost:${opts.webPort}/`, () => errors)
  } catch (err) {
    await stop()
    throw err
  }
  return { stop, url: `http://localhost:${opts.webPort}` }
}
