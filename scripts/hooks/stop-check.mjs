// Claude Code Stop hook: runs `npm run check:quick` when the agent finishes a turn.
// On failure it blocks the stop once and sends the output back to fix.
// If the agent is already continuing because of this hook, it lets it stop, so it can't loop.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

if (JSON.parse(readFileSync(0, 'utf8')).stop_hook_active) process.exit(0)

const { status, stdout, stderr } = spawnSync('npm run check:quick', {
  cwd: process.env.CLAUDE_PROJECT_DIR,
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
if (status === 0) process.exit(0)

console.error(`npm run check:quick failed. Fix every failure:\n\n${stdout}${stderr}`)
process.exit(2)
