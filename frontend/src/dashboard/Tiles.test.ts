import { describe, expect, it } from 'vitest'
import { sparkPoints } from './Tiles'

describe('sparkPoints', () => {
  it('draws a flat line along the bottom for an all-zero or flat series', () => {
    for (const values of [new Array<number>(12).fill(0), new Array<number>(12).fill(5)]) {
      const pts = sparkPoints(values)
      expect(pts).toHaveLength(12)
      expect(pts.every(([x, y]) => Number.isFinite(x) && y === 31)).toBe(true)
    }
  })
  it('puts the low value at the bottom and the high value at the top', () => {
    expect(sparkPoints([0, 10])).toEqual([
      [3, 31],
      [93, 3],
    ])
  })
})
