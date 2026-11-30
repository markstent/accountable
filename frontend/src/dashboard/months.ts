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
export function useMonthTick() {
  const [narrow, setNarrow] = useState(false)
  const tick = (m: string) => (narrow ? monthShort(m)[0] : monthShort(m))
  const onResize = (width: number) => setNarrow(width < 480)
  return { tick, onResize }
}
