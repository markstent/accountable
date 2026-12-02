import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// Resolves the tokens in tokens.css the way the browser does, in each mode, and checks the
// contrast rules in docs/spec.md (Color tokens): text at least 4.5:1 against what it sits on,
// large figures, icons and focus rings at least 3:1.

type RGBA = [number, number, number, number]
type Mode = 'light' | 'dark'

const css = readFileSync(path.resolve(__dirname, 'tokens.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
)

function block(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) return new Map()
  const body = css.slice(start + selector.length + 2, css.indexOf('\n}', start))
  return new Map(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].replace(/\s+/g, ' ')]),
  )
}

const LIGHT = block(':root')
const DARK = block(":root[data-theme='dark']")

const raw = (name: string, mode: Mode) => {
  const v = (mode === 'dark' && DARK.get(name)) || LIGHT.get(name)
  if (!v) throw new Error(`No token ${name}`)
  return v
}

function hex(v: string): RGBA {
  const h = v.slice(1)
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)).concat(1) as RGBA
}

/** Splits on the commas that are not inside brackets. */
function args(v: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of v) {
    if (ch === ',' && depth === 0) {
      out.push(cur.trim())
      cur = ''
      continue
    }
    if (ch === '(') depth++
    if (ch === ')') depth--
    cur += ch
  }
  return [...out, cur.trim()]
}

function color(v: string, mode: Mode): RGBA {
  v = v.trim()
  if (v === 'transparent') return [0, 0, 0, 0]
  if (v.startsWith('#')) return hex(v)
  const fn = /^([\w-]+)\((.*)\)$/.exec(v)
  if (!fn) throw new Error(`Can't read the color ${v}`)
  const [, name, inner] = fn
  if (name === 'var') return color(raw(inner.trim(), mode), mode)
  if (name === 'rgba' || name === 'rgb') {
    const [r, g, b, a = '1'] = args(inner)
    return [Number(r), Number(g), Number(b), Number(a)]
  }
  if (name === 'color-mix') {
    // color-mix(in srgb, A p%, B): premultiplied interpolation, as browsers do it.
    const [space, first, second] = args(inner)
    expect(space).toBe('in srgb')
    const m = /^(.*) (\d+(?:\.\d+)?)%$/.exec(first)!
    const p = Number(m[2]) / 100
    const a = color(m[1], mode)
    const b = color(second, mode)
    const alpha = a[3] * p + b[3] * (1 - p)
    if (alpha === 0) return [0, 0, 0, 0]
    const ch = (i: number) => (a[i] * a[3] * p + b[i] * b[3] * (1 - p)) / alpha
    return [ch(0), ch(1), ch(2), alpha]
  }
  throw new Error(`Can't read the color ${v}`)
}

/** A color drawn over an opaque one. */
const over = (top: RGBA, under: RGBA): RGBA =>
  [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1) as RGBA

/** A token as it shows on a stack of surfaces, the first one at the bottom. */
function shown(mode: Mode, ...stack: string[]): RGBA {
  let c = color('#000', mode)
  for (const t of stack) c = over(color(`var(${t})`, mode), c)
  return c
}

function luminance([r, g, b]: RGBA) {
  const lin = (v: number) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function ratio(a: RGBA, b: RGBA) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Text token over a stack of surfaces, measured against the top of the stack. */
const contrast = (mode: Mode, text: string, ...stack: string[]) =>
  ratio(shown(mode, ...stack, text), shown(mode, ...stack))

const STAGES = ['s-new', 's-qual', 's-prop', 's-neg', 's-won', 's-lost']
const SURFACES = [['--bg'], ['--bg', '--panel'], ['--bg', '--well']]

function pairs(mode: Mode): { text: [string, ...string[]][]; large: [string, ...string[]][] } {
  const text: [string, ...string[]][] = []
  for (const s of SURFACES)
    for (const t of [
      '--ink',
      '--muted',
      '--primary-ink',
      '--marigold-ink',
      '--info-ink',
      '--alert-ink',
    ])
      text.push([t, ...s])
  text.push(['--on-fill', '--bg', '--alert-fill'])
  if (mode === 'light') text.push(['--on-fill', '--bg', '--info-ink'])
  text.push(['--on-fill', '--bg', '--s-prop'], ['--on-fill', '--bg', '--s-neg'])
  for (const f of ['--primary', '--s-new', '--s-qual', '--s-won', '--s-lost'])
    text.push(['--on-light', '--bg', f])
  for (const s of STAGES) {
    const head = ['--bg', '--well', `--${s}-head`]
    text.push([`--${s}-ink`, ...head], ['--head-muted', ...head], ['--ink', ...head])
  }
  text.push(['--head-link', '--bg', '--well', '--s-won-head'])
  text.push(['--head-link', '--bg', '--well', '--s-lost-head'])
  // Status chips and timeline tags: a wash of the color behind its ink, on a panel.
  for (const [ink, wash] of [
    ['--marigold-ink', '--marigold-wash'],
    ['--info-ink', '--info-wash'],
    ['--primary-ink', '--primary-wash'],
    ['--alert-ink', '--alert-wash'],
  ])
    text.push([ink, '--bg', '--panel', wash])
  // The top bar, its phone menu and the chart tooltip.
  text.push(['--mist', '--top'], ['--top-brand', '--top'], ['--primary', '--top', '--top-on'])
  text.push(['--mist', '--top', '--top-hover'])
  text.push(['--mist', '--bg', '--panel', '--tip'], ['--on-fill', '--bg', '--panel', '--tip'])
  // Secondary buttons and fields.
  text.push(['--ink', '--bg', '--btn-sec'], ['--ink', '--bg', '--panel', '--btn-sec'])

  const large: [string, ...string[]][] = [
    ['--info', '--bg'],
    ['--info', '--bg', '--panel'],
    ['--primary', '--top'],
    ['--muted', '--bg', '--panel'],
  ]
  return { text, large }
}

describe.each(['light', 'dark'] as Mode[])('%s mode', (mode) => {
  const { text, large } = pairs(mode)
  it.each(text.map((p) => [p.join(' on '), p] as const))(
    'text %s reaches 4.5:1',
    (_, [t, ...stack]) => {
      expect(contrast(mode, t, ...stack)).toBeGreaterThanOrEqual(4.5)
    },
  )
  it.each(large.map((p) => [p.join(' on '), p] as const))(
    'figure or ring %s reaches 3:1',
    (_, [t, ...stack]) => {
      expect(contrast(mode, t, ...stack)).toBeGreaterThanOrEqual(3)
    },
  )
})

describe('tokens', () => {
  it('has a dark value for every color that changes with the mode', () => {
    for (const name of ['--bg', '--panel', '--top', '--well', '--ink', '--tint', '--info-ink'])
      expect(DARK.has(name), name).toBe(true)
  })
  it('keeps the brand values the spec names', () => {
    expect(color('var(--bg)', 'light')).toEqual(hex('#f0f4f5'))
    expect(color('var(--bg)', 'dark')).toEqual(hex('#04232e'))
    expect(color('var(--panel)', 'dark')).toEqual(hex('#000000'))
    expect(color('var(--top)', 'dark')).toEqual(hex('#000000'))
    expect(color('var(--alert-fill)', 'light')).toEqual(hex('#c8244d'))
    expect(color('var(--s-prop)', 'light')).toEqual(hex('#147ca0'))
    expect(color('var(--s-neg)', 'light')).toEqual(hex('#0a6280'))
  })
  it('mixes colors the way the browser does', () => {
    expect(color('color-mix(in srgb, #073b4c 72%, transparent)', 'light')).toEqual([
      7, 59, 76, 0.72,
    ])
    expect(color('color-mix(in srgb, #000 50%, #fff)', 'light')).toEqual([127.5, 127.5, 127.5, 1])
    expect(ratio(hex('#fff'), hex('#000'))).toBeCloseTo(21)
    expect(() => color('hsl(0 0% 0%)', 'light')).toThrow()
  })
})
