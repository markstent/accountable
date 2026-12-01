import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import type { Deal, Pipeline, Stage } from '../lib/api'
import { moveCard } from '../lib/board'
import { useMoveDeal, usePipeline } from '../lib/queries'
import { stage as stageInfo } from '../lib/stages'
import { CardView } from './Card'
import { Column } from './Column'

type Layout = Record<Stage, Deal[]>

const layoutOf = (board: Pipeline) =>
  Object.fromEntries(board.columns.map((c) => [c.stage, c.deals])) as Layout

/** The column a card, or a column itself, belongs to in this layout. */
const containerOf = (layout: Layout, id: UniqueIdentifier) =>
  typeof id === 'string'
    ? (id as Stage)
    : (Object.keys(layout) as Stage[]).find((s) => layout[s].some((d) => d.id === id))

// dnd-kit registers every card as a drop target, and that costs more than twice as much for every doubling
// of cards. So a column draws its first cards, and a sentinel under it draws 200 more when it scrolls near.
const WINDOW = 200

export function Board() {
  const { data: board, isError } = usePipeline()
  const qc = useQueryClient()
  const move = useMoveDeal()
  const [activeId, setActiveId] = useState<number | null>(null)
  const [layout, setLayout] = useState<Layout | null>(null)
  // How many cards each column draws: grows with the page for that column alone, or past where the keyboard is.
  const [limits, setLimits] = useState<Partial<Record<Stage, number>>>({})
  const [reach, setReach] = useState<Partial<Record<Stage, number>>>({})
  // After a drop, focus goes to the card's link once it is drawn in its new column (it is remounted there).
  const refocus = useRef<{ id: number; stage: Stage } | null>(null)
  useEffect(() => {
    const want = refocus.current
    const link =
      want &&
      document.querySelector<HTMLElement>(
        `[data-stage="${want.stage}"] a.card[href="/deals/${want.id}"]`,
      )
    if (link) {
      refocus.current = null
      link.focus()
    }
  })
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  if (isError)
    return <p className="muted">Can't load the pipeline. Is Accountable still running?</p>
  if (!board) return <div className="board" aria-busy="true" />

  // While a card is held, it moves between columns in this local layout only (never the cache or
  // the server), so the target column opens a gap. Totals come from the board and change on drop.
  const current = layout ?? layoutOf(board)
  const all = board.columns.flatMap((c) => c.deals)
  const nameOf = (id: unknown) => all.find((d) => d.id === id)?.name ?? 'Deal'
  const label = (s: Stage) => stageInfo(s).label

  /** Where the held card sits now: its column and index, or what it would take over `over`. */
  const place = (active: DragOverEvent['active'], over: DragOverEvent['over']) => {
    const stage = containerOf(current, active.id)
    if (!over || !stage) return null
    const overStage = containerOf(current, over.id)!
    const at = current[overStage].findIndex((d) => d.id === over.id)
    return {
      stage: overStage,
      index: at < 0 ? current[overStage].length - (overStage === stage ? 1 : 0) : at,
    }
  }
  const where = (p: { stage: Stage; index: number } | null) =>
    p ? `${label(p.stage)}, position ${p.index + 1}` : ''
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}`,
    onDragOver: ({ active, over }) => {
      const p = place(active, over)
      return p ? `${nameOf(active.id)} is over ${where(p)}` : undefined
    },
    onDragEnd: ({ active, over }) => {
      const p = place(active, over)
      return p ? `${nameOf(active.id)} moved to ${where(p)}` : `${nameOf(active.id)} was dropped`
    },
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled`,
  }

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return
    const from = containerOf(current, active.id)
    const to = containerOf(current, over.id)
    // The keyboard can only step to cards that are drawn, so keep two more drawn below the one it is over.
    if (to) {
      const need = current[to].findIndex((d) => d.id === over.id) + 2
      setReach((r) => ((r[to] ?? 0) >= need ? r : { ...r, [to]: need }))
    }
    if (!from || !to || from === to) return
    const moving = current[from].find((d) => d.id === active.id)!
    const rest = current[to].filter((d) => d.id !== active.id)
    const hovered = rest.findIndex((d) => d.id === over.id)
    const top = active.rect.current.translated?.top ?? 0
    // Over the column itself, not a card: the top, as the spec says for a drop not aimed at a place.
    const index = hovered < 0 ? 0 : hovered + (top > over.rect.top + over.rect.height / 2 ? 1 : 0)
    setLayout({
      ...current,
      [from]: current[from].filter((d) => d.id !== active.id),
      [to]: [...rest.slice(0, index), moving, ...rest.slice(index)],
    })
  }

  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    setActiveId(null)
    setLayout(null)
    setReach({})
    const id = active.id as number
    const stage = containerOf(current, id)
    if (!over || !stage) return
    refocus.current = { id, stage }
    const column = current[stage]
    const overAt = column.findIndex((d) => d.id === over.id)
    // Dropped on a card of this column: take its slot. Dropped on the column itself: stay put.
    const index = overAt < 0 ? column.findIndex((d) => d.id === id) : overAt
    // The dropped card stays drawn, so focus can go back to it.
    setLimits((l) => ((l[stage] ?? WINDOW) > index ? l : { ...l, [stage]: index + 1 }))
    const was = board.columns.find((c) => c.deals.some((d) => d.id === id))!
    if (was.stage === stage && was.deals.findIndex((d) => d.id === id) === index) return
    const next = moveCard(board, id, stage, index, format(new Date(), 'yyyy-MM-dd'))
    await qc.cancelQueries({ queryKey: ['pipeline'] })
    qc.setQueryData(['pipeline'], next.board)
    move.mutate(
      { id, stage, above_id: next.aboveId, below_id: next.belowId },
      {
        onError: () => {
          refocus.current = null
          qc.setQueryData(['pipeline'], board)
          toast.error("The move wasn't saved. Check that Accountable is still running.")
        },
      },
    )
  }
  const onDragCancel = () => {
    setActiveId(null)
    setLayout(null)
    setReach({})
  }

  // A held card always stays drawn, wherever it is in the column.
  const shown = board.columns.map((c) => {
    const deals = layout ? layout[c.stage] : c.deals
    const held = activeId === null ? -1 : deals.findIndex((d) => d.id === activeId)
    const drawn = Math.max(limits[c.stage] ?? WINDOW, held + 1, reach[c.stage] ?? 0)
    return { ...c, deals: deals.slice(0, drawn), more: deals.length > drawn }
  })
  const active = activeId === null ? null : all.find((d) => d.id === activeId)
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      accessibility={{ announcements }}
      // Cards drawn lazily change height as they come on screen, so measure again while dragging.
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={({ active }) => setActiveId(active.id as number)}
      onDragOver={onDragOver}
      onDragEnd={(event) => void onDragEnd(event)}
      onDragCancel={onDragCancel}
    >
      <div className="board">
        {shown.map(({ more, ...c }) => (
          <Column
            key={c.stage}
            column={c}
            more={more}
            step={WINDOW}
            onNearEnd={() => setLimits((l) => ({ ...l, [c.stage]: c.deals.length + WINDOW }))}
            onFarBelow={(keep) => {
              if (activeId !== null) return
              const next = Math.max(WINDOW, Math.ceil(keep / WINDOW) * WINDOW)
              setLimits((l) => ((l[c.stage] ?? WINDOW) > next ? { ...l, [c.stage]: next } : l))
            }}
            openTotal={board.open_total_cents}
          />
        ))}
      </div>
      <DragOverlay>{active && <CardView deal={active} overlay />}</DragOverlay>
    </DndContext>
  )
}
