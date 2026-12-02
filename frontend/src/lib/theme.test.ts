import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getTheme, setTheme, THEME_KEY, useTheme } from './theme'

const html = document.documentElement

afterEach(() => {
  vi.restoreAllMocks()
  html.removeAttribute('data-theme')
  localStorage.clear()
})

describe('theme', () => {
  it('is light when nothing is stored', () => {
    expect(getTheme()).toBe('light')
    expect(html).not.toHaveAttribute('data-theme')
  })

  it('sets and stores dark, then light', () => {
    setTheme('dark')
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    setTheme('light')
    expect(html).not.toHaveAttribute('data-theme')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
  })

  it('still switches when storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => setTheme('dark')).not.toThrow()
    expect(getTheme()).toBe('dark')
  })

  it('re-renders every hook user on change', () => {
    const a = renderHook(() => useTheme())
    const b = renderHook(() => useTheme())
    act(() => a.result.current[1]())
    expect(a.result.current[0]).toBe('dark')
    expect(b.result.current[0]).toBe('dark')
    act(() => b.result.current[1]())
    expect(a.result.current[0]).toBe('light')
  })
})

describe('inline script in index.html', () => {
  const code = /<script>([\s\S]*?)<\/script>/.exec(readFileSync('index.html', 'utf8'))![1]
  const run = () => void runInNewContext(code, { localStorage, document })

  it.each([
    ['dark', 'dark'],
    ['light', undefined],
    ['garbage', undefined],
    [null, undefined],
  ])('with %j stored gives %j', (stored, expected) => {
    if (stored) localStorage.setItem(THEME_KEY, stored)
    run()
    expect(html.dataset.theme).toBe(expected)
  })

  it('does not throw when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(run).not.toThrow()
    expect(html.dataset.theme).toBeUndefined()
  })
})
