import { renderHook, act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useMonthTick } from './months'

describe('useMonthTick', () => {
  it('switches to single letters below the width it is given', () => {
    const { result } = renderHook(() => useMonthTick(290))
    act(() => result.current.onResize(300))
    expect(result.current.tick('2026-11')).toBe('Nov')
    act(() => result.current.onResize(280))
    expect(result.current.tick('2026-11')).toBe('N')
  })
})
