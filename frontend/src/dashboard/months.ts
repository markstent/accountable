import { format, parseISO } from 'date-fns'
import { useState } from 'react'

// Months arrive as "2026-11".
const at = (m: string) => parseISO(`${m}-01`)

/** "Nov" */
export const monthShort = (m: string) => format(at(m), 'MMM')
/** "Nov 2026" */
export const monthYear = (m: string) => format(at(m), 'MMM yyyy')
/** "November" */
export const monthName = (m: string) => format(at(m), 'MMMM')
/** "November 2026" */
export const monthFull = (m: string) => format(at(m), 'MMMM yyyy')

/** "Nov", or "N" when the chart is too narrow for twelve three-letter months (as in mockup B). */
export function useMonthTick(narrowBelow: number) {
  const [narrow, setNarrow] = useState(false)
  const tick = (m: string) => (narrow ? monthShort(m)[0] : monthShort(m))
  // Three 10px mono letters are about 18px wide, so the revenue chart (48px y axis) fits twelve down to 290.
  // The won and lost chart switches below 320 because mockup B shows it with single letters in a 390 window.
  const onResize = (width: number) => setNarrow(width < narrowBelow)
  return { tick, onResize }
}
