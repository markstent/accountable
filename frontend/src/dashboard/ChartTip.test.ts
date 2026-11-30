import { describe, expect, it } from 'vitest'
import { niceTicks } from './ChartTip'

describe('niceTicks', () => {
  it('gives round money steps as in mockup B', () => {
    expect(niceTicks(22_000_000)).toEqual([0, 5e6, 10e6, 15e6, 20e6, 25e6])
    expect(niceTicks(26_500_000)).toEqual([0, 5e6, 10e6, 15e6, 20e6, 25e6, 30e6])
  })
  it('gives whole steps for counts', () => {
    expect(niceTicks(7, true)).toEqual([0, 2, 4, 6, 8])
    expect(niceTicks(3, true)).toEqual([0, 1, 2, 3, 4])
    expect(niceTicks(1, true)).toEqual([0, 1, 2])
  })
  it('never breaks on zero', () => {
    expect(niceTicks(0)).toEqual([0, 1])
    expect(niceTicks(25_000_000)).toEqual([0, 5e6, 10e6, 15e6, 20e6, 25e6, 30e6])
  })
})
