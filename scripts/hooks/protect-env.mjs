// Claude Code PreToolUse hook: blocks any edit to a .env file.
// File tools are blocked by path; shell commands are blocked when they name a .env file
// and write to something (redirect, tee, sed -i, mv, cp, rm, truncate...).
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

const { tool_name: tool, tool_input: args = {} } = JSON.parse(readFileSync(0, 'utf8'))

const editTools = ['Edit', 'MultiEdit', 'Write', 'NotebookEdit']
const path = args.file_path ?? args.notebook_path ?? ''
const fileEdit = editTools.includes(tool) && basename(path) === '.env'

// ponytail: a heuristic for shell commands, a determined script can still get round it.
const command = tool === 'Bash' ? (args.command ?? '') : ''
const namesEnv = /(^|[\s'"=/<>])\.env(?![\w.-])/.test(command)
const writes = />|\btee\b|\bsed\b.*\s-i|\b(mv|cp|rm|truncate|dd|install|ln|chmod)\b/.test(command)

if (fileEdit || (namesEnv && writes)) {
  console.error('Editing .env is blocked. Ask the user to change it themselves.')
  process.exit(2)
}
