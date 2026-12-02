import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// Every color lives in tokens.css (docs/spec.md, Color tokens); anywhere else, a literal would
// stay the same color when the mode changes.
const SRC = path.resolve(__dirname, '..')
const LITERAL = /(#|%23)[0-9a-f]{3,8}\b|\brgba?\(/gi

const sources = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((f) => /\.(css|tsx?)$/.test(f))
  .filter((f) => !/\.test\.tsx?$|^test-|[\\/]test-|tokens\.css$/.test(f))

describe('color literals', () => {
  it('finds the source files', () => {
    expect(sources).toContain(path.join('styles', 'components.css'))
    expect(sources).toContain(path.join('pipeline', 'Column.tsx'))
  })
  it.each(sources)('%s names no color of its own', (file) => {
    const text = readFileSync(path.join(SRC, file), 'utf8')
    const found = text
      .split('\n')
      .flatMap((line, i) => (line.match(LITERAL) ?? []).map((m) => `${i + 1}: ${m}`))
    expect(found).toEqual([])
  })
  it('catches a literal', () => {
    expect('a { color: #fff; background: rgba(0, 0, 0, 0.1) }'.match(LITERAL)).toHaveLength(2)
    expect(`url("data:image/svg+xml,stroke='%23073B4C'")`.match(LITERAL)).toHaveLength(1)
  })
})
