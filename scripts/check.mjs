// Runs every quality check, even after one fails, then exits non-zero if any failed.
// --quick skips the end-to-end tests.
import { spawnSync } from 'node:child_process'

const quick = process.argv.includes('--quick')
// npm_execpath is npm's own JS entry point, so this works the same on Windows.
const npm = [process.execPath, process.env.npm_execpath]

const checks = [
  ['prettier', [...npm, 'exec', '--', 'prettier', '--check', '.']],
  ['eslint', [...npm, 'run', 'lint']],
  ['tsc', [...npm, 'run', 'typecheck']],
  ['ruff format', ['uv', 'run', 'ruff', 'format', '--check']],
  ['ruff check', ['uv', 'run', 'ruff', 'check']],
  ['ty', ['uv', 'run', 'ty', 'check']],
  ['gitleaks', ['gitleaks', 'dir', '.', '--no-banner', '--redact']],
  ['gitleaks history', ['gitleaks', 'git', '.', '--no-banner', '--redact']],
  ...(quick
    ? [
        ['unit tests (front)', [...npm, 'run', 'test:front']],
        ['unit tests (back)', [...npm, 'run', 'test:back']],
      ]
    : [['tests', [...npm, 'test']]]),
]

const results = checks.map(([name, [command, ...args]]) => {
  console.log(`\n=== ${name} ===`)
  const { status, error } = spawnSync(command, args, { stdio: 'inherit' })
  if (error) console.error(`Could not run ${command}: ${error.message}`)
  return { name, ok: status === 0 }
})

console.log('\nCheck summary')
for (const { name, ok } of results) console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}`)
process.exit(results.every((r) => r.ok) ? 0 : 1)
