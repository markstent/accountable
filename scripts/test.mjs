// Runs every test suite, even after one fails, then exits non-zero if any failed.
import { spawnSync } from 'node:child_process'

const suites = ['test:front', 'test:back', 'test:e2e']
// npm_execpath is npm's own JS entry point, so this works the same on Windows.
const npm = process.env.npm_execpath

const results = suites.map((suite) => {
  const { status } = spawnSync(process.execPath, [npm, 'run', suite], { stdio: 'inherit' })
  return { suite, ok: status === 0 }
})

console.log('\nTest summary')
for (const { suite, ok } of results) console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${suite}`)
process.exit(results.every((r) => r.ok) ? 0 : 1)
