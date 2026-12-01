import { describe, expect, it } from 'vitest'
import type { Deal, Pipeline, Stage } from './api'
import { moveCard } from './board'
import { STAGES, usualProbability } from './stages'

const TODAY = '2026-11-27'

function deal(
  id: number,
  stage: Stage,
  value: number,
  close_date: string | null = '2026-12-31',
): Deal {
  const probability = usualProbability(stage)
  return {
    id,
    name: `Deal ${id}`,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    stage,
    value_cents: value,
    probability,
    expected_cents: Math.floor((value * probability + 50) / 100),
    close_date,
    is_late: false,
    position: id,
    created_at: '',
    updated_at: '',
  }
}

/** Builds a board whose totals are right, the way the API would send it. */
function board(byStage: Partial<Record<Stage, Deal[]>>): Pipeline {
  // moveCard recomputes totals; a move of a card onto itself gives a consistent starting board.
  const columns = STAGES.map((s) => {
    const deals = byStage[s.key] ?? []
    return {
      stage: s.key,
      count: deals.length,
      total_cents: deals.reduce((n, d) => n + d.value_cents, 0),
      expected_cents: Math.floor(
        (deals.reduce((n, d) => n + d.value_cents * d.probability, 0) + 50) / 100,
      ),
      deals,
    }
  })
  const open = columns.slice(0, 4)
  return {
    open_total_cents: open.reduce((n, c) => n + c.total_cents, 0),
    open_expected_cents: Math.floor(
      (open.reduce(
        (n, c) => n + c.deals.reduce((m, d) => m + d.value_cents * d.probability, 0),
        0,
      ) +
        50) /
        100,
    ),
    columns,
  }
}
const col = (b: Pipeline, s: Stage) => b.columns.find((c) => c.stage === s)!
const ids = (b: Pipeline, s: Stage) => col(b, s).deals.map((d) => d.id)

const start = () =>
  board({
    new: [deal(1, 'new', 10000), deal(2, 'new', 20000), deal(3, 'new', 30000)],
    proposal: [deal(4, 'proposal', 100000), deal(5, 'proposal', 50000)],
    won: [deal(6, 'won', 70000, '2026-11-01')],
    lost: [deal(7, 'lost', 5000, '2026-10-01')],
  })

describe('moveCard within a column', () => {
  it('moves to the top, middle and bottom with the right neighbours', () => {
    const b = start()
    const top = moveCard(b, 3, 'new', 0, TODAY)
    expect(ids(top.board, 'new')).toEqual([3, 1, 2])
    expect([top.aboveId, top.belowId]).toEqual([null, 1])
    const mid = moveCard(b, 1, 'new', 1, TODAY)
    expect(ids(mid.board, 'new')).toEqual([2, 1, 3])
    expect([mid.aboveId, mid.belowId]).toEqual([2, 3])
    const bottom = moveCard(b, 1, 'new', 2, TODAY)
    expect(ids(bottom.board, 'new')).toEqual([2, 3, 1])
    expect([bottom.aboveId, bottom.belowId]).toEqual([3, null])
  })

  it('changes no stage fields and no totals, and leaves the old board alone', () => {
    const b = start()
    const moved = moveCard(b, 1, 'new', 2, TODAY)
    const withoutDeals = (board: typeof b) => board.columns.map((c) => ({ ...c, deals: [] }))
    expect(withoutDeals(moved.board)).toEqual(withoutDeals(b))
    expect(moved.board.open_total_cents).toBe(b.open_total_cents)
    expect(moved.board.open_expected_cents).toBe(b.open_expected_cents)
    expect(col(moved.board, 'new').deals.find((d) => d.id === 1)).toEqual(col(b, 'new').deals[0])
    expect(ids(b, 'new')).toEqual([1, 2, 3])
  })
})

describe('moveCard between columns', () => {
  it('changes stage, probability, expected and both columns', () => {
    const b = start()
    const { board: nb, aboveId, belowId } = moveCard(b, 4, 'new', 1, TODAY)
    const card = col(nb, 'new').deals[1]
    expect(card).toMatchObject({
      id: 4,
      stage: 'new',
      probability: 10,
      expected_cents: 10000,
      close_date: '2026-12-31',
    })
    expect([aboveId, belowId]).toEqual([1, 2])
    expect(col(nb, 'proposal')).toMatchObject({
      count: 1,
      total_cents: 50000,
      expected_cents: 25000,
    })
    expect(col(nb, 'new')).toMatchObject({ count: 4, total_cents: 160000, expected_cents: 16000 })
    expect(nb.open_total_cents).toBe(b.open_total_cents)
    expect(nb.open_expected_cents).toBe(
      10000 * 0.1 + 20000 * 0.1 + 30000 * 0.1 + 100000 * 0.1 + 50000 * 0.5,
    )
  })

  it('moves into an empty column', () => {
    const { board: nb, aboveId, belowId } = moveCard(start(), 1, 'negotiation', 0, TODAY)
    expect(ids(nb, 'negotiation')).toEqual([1])
    expect(col(nb, 'negotiation')).toMatchObject({
      count: 1,
      total_cents: 10000,
      expected_cents: 7500,
    })
    expect([aboveId, belowId]).toEqual([null, null])
  })

  it('recomputes is_late from the close date', () => {
    const b = board({
      won: [deal(1, 'won', 1000, '2026-11-01')],
      new: [deal(2, 'new', 1000, '2026-11-20')],
    })
    expect(moveCard(b, 1, 'proposal', 0, TODAY).board.columns[2].deals[0]).toMatchObject({
      is_late: true,
      close_date: '2026-11-01',
      probability: 50,
    })
    expect(col(b, 'new').deals[0].is_late).toBe(false)
    expect(moveCard(b, 2, 'won', 0, TODAY).board.columns[4].deals[0].is_late).toBe(false)
  })
})

describe('moveCard into and out of Won and Lost', () => {
  it('into Won sets today and 100%, grows Won and drops the open totals', () => {
    const b = start()
    const { board: nb } = moveCard(b, 4, 'won', 0, TODAY)
    expect(col(nb, 'won').deals[0]).toMatchObject({
      id: 4,
      stage: 'won',
      probability: 100,
      close_date: TODAY,
      expected_cents: 100000,
      is_late: false,
    })
    expect(col(nb, 'won')).toMatchObject({ count: 2, total_cents: 170000, expected_cents: 170000 })
    expect(nb.open_total_cents).toBe(b.open_total_cents - 100000)
    expect(nb.open_expected_cents).toBe(b.open_expected_cents - 50000)
  })

  it('into Lost sets probability 0', () => {
    const { board: nb } = moveCard(start(), 4, 'lost', 1, TODAY)
    expect(col(nb, 'lost').deals[1]).toMatchObject({
      probability: 0,
      expected_cents: 0,
      close_date: TODAY,
    })
    expect(col(nb, 'lost')).toMatchObject({ count: 2, total_cents: 105000, expected_cents: 0 })
  })

  it('out of Won removes it from Won and keeps the close date', () => {
    const b = start()
    const { board: nb } = moveCard(b, 6, 'qualified', 0, TODAY)
    expect(col(nb, 'won')).toMatchObject({ count: 0, total_cents: 0, expected_cents: 0 })
    expect(col(nb, 'qualified').deals[0]).toMatchObject({
      probability: 25,
      close_date: '2026-11-01',
      is_late: true,
    })
    expect(nb.open_total_cents).toBe(b.open_total_cents + 70000)
  })
})

describe('moveCard totals', () => {
  it('match a hand-computed example with rounding', () => {
    // 333 cents at 10% = 33.3 -> 33; 4999 at 10% = 499.9 -> 500; the column sums the exact products first.
    const b = board({
      qualified: [deal(1, 'qualified', 333), deal(2, 'qualified', 4999)],
      new: [deal(3, 'new', 4999)],
    })
    const { board: nb } = moveCard(b, 3, 'new', 0, TODAY)
    expect(col(nb, 'new').expected_cents).toBe(500) // (4999 * 10 + 50) // 100
    expect(col(nb, 'qualified').expected_cents).toBe(Math.floor(((333 + 4999) * 25 + 50) / 100)) // 1333
    // moving 333 into New: (333*10 + 4999*10 + 50) // 100 = 533, not 33 + 500
    const { board: nb2 } = moveCard(b, 1, 'new', 0, TODAY)
    expect(col(nb2, 'new').expected_cents).toBe(533)
    expect(col(nb2, 'new').deals.map((d) => d.expected_cents)).toEqual([33, 500])
    expect(nb2.open_expected_cents).toBe(Math.floor((5332 * 10 + 4999 * 25 + 50) / 100)) // 1783
  })
})
