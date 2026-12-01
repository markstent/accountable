import type { Column, Deal, Pipeline, Stage } from './api'
import { OPEN_STAGES, usualProbability } from './stages'

const OPEN = new Set<Stage>(OPEN_STAGES.map((s) => s.key))

// Same rounding as the backend: per deal (value * probability + 50) // 100, per column on the sum.
const expected = (weighted: number) => Math.floor((weighted + 50) / 100)
const weightOf = (deals: Deal[]) => deals.reduce((n, d) => n + d.value_cents * d.probability, 0)

function withTotals(stage: Stage, deals: Deal[]): Column {
  return {
    stage,
    count: deals.length,
    total_cents: deals.reduce((n, d) => n + d.value_cents, 0),
    expected_cents: expected(weightOf(deals)),
    deals,
  }
}

/**
 * The board after dropping a card at `toIndex` (its index in the target column once it has been
 * taken out of its old place). A new board; aboveId and belowId are the cards now next to it,
 * which is what the move request sends.
 */
export function moveCard(
  board: Pipeline,
  dealId: number,
  toStage: Stage,
  toIndex: number,
  today: string,
) {
  const from = board.columns.find((c) => c.deals.some((d) => d.id === dealId))!
  const old = from.deals.find((d) => d.id === dealId)!
  let card = old
  if (from.stage !== toStage) {
    const probability = usualProbability(toStage)
    const close_date = OPEN.has(toStage) ? old.close_date : today
    card = {
      ...old,
      stage: toStage,
      probability,
      close_date,
      expected_cents: Math.floor((old.value_cents * probability + 50) / 100),
      is_late: OPEN.has(toStage) && close_date !== null && close_date < today,
    }
  }
  const columns = board.columns.map((c) => {
    if (c.stage !== from.stage && c.stage !== toStage) return c
    const deals = c.deals.filter((d) => d.id !== dealId)
    if (c.stage === toStage) deals.splice(toIndex, 0, card)
    return withTotals(c.stage, deals)
  })
  const open = columns.filter((c) => OPEN.has(c.stage))
  const target = columns.find((c) => c.stage === toStage)!.deals
  const at = target.findIndex((d) => d.id === dealId)
  return {
    board: {
      open_total_cents: open.reduce((n, c) => n + c.total_cents, 0),
      open_expected_cents: expected(open.reduce((n, c) => n + weightOf(c.deals), 0)),
      columns,
    },
    aboveId: target[at - 1]?.id ?? null,
    belowId: target[at + 1]?.id ?? null,
  }
}
