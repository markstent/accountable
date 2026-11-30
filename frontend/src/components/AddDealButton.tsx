import { useState } from 'react'
import { Plus } from 'lucide-react'
import { DealForm } from './DealForm'

/** The "Add deal" header action on the dashboard and the pipeline, as in mockup B. */
export function AddDealButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        Add deal
      </button>
      <DealForm open={open} onOpenChange={setOpen} />
    </>
  )
}
