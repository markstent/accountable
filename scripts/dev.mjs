import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const frontend = path.join(root, 'frontend')
const viteBin = path.join(
  path.dirname(createRequire(path.join(frontend, 'package.json')).resolve('vite/package.json')),
  'bin',
  'vite.js',
)

const children = [
  spawn('uv', ['run', 'uvicorn', 'app.main:create_app', '--factory', '--port', '8000'], {
    cwd: root,
    stdio: 'inherit',
  }),
  spawn(process.execPath, [viteBin, '--port', '5173', '--strictPort'], {
    cwd: frontend,
    stdio: 'inherit',
  }),
]

let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  for (const c of children) {
    if (c.exitCode !== null || !c.pid) continue
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      c.kill('SIGTERM')
    }
  }
  setTimeout(() => process.exit(code), 500)
}

for (const c of children) {
  c.on('error', (err) => {
    console.error(err.message)
    stop(1)
  })
  c.on('exit', (code) => stop(code ?? 0))
}
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())

console.log('Accountable is running: open http://localhost:5173')
