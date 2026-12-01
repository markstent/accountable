import { AlertDialog } from 'radix-ui'
import { toast } from 'sonner'
import type { ContactImpact, DealImpact, ImpactOf, Kind, OrganizationImpact } from '../lib/api'
import { useDelete, useDeleteImpact } from '../lib/queries'
import { useReturnFocus } from './RecordDialog'

const noun = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** The question and what happens to linked records (the spec's delete rule). */
export function deleteMessage<K extends Kind>(
  kind: K,
  name: string,
  impact: ImpactOf[K],
): { title: string; text: string } {
  const title = `Delete ${name}?`
  if (kind === 'organizations') {
    const { contacts, deals } = impact as OrganizationImpact
    const parts = [
      contacts && noun(contacts, 'contact', 'contacts'),
      deals && noun(deals, 'deal', 'deals'),
    ].filter(Boolean)
    return {
      title,
      text: parts.length
        ? `Its ${parts.join(' and ')} will stay, with no organization.`
        : 'It has no contacts or deals.',
    }
  }
  if (kind === 'contacts') {
    const { deals, activities } = impact as ContactImpact
    const parts = [
      deals && `Its ${noun(deals, 'deal', 'deals')} will stay, with no main contact.`,
      activities && `Its ${noun(activities, 'activity', 'activities')} will be deleted.`,
    ].filter(Boolean)
    return { title, text: parts.length ? parts.join(' ') : 'It has no deals or activities.' }
  }
  const { activities } = impact as DealImpact
  return {
    title,
    text: activities
      ? `Its ${noun(activities, 'activity', 'activities')} will be deleted, including stage changes.`
      : 'It has no activities.',
  }
}

type Props = {
  kind: Kind
  id: number
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

export function ConfirmDelete({ open, ...props }: Props) {
  // Mounted only while open, so the linked counts are always fetched fresh.
  return open ? <ConfirmDialog {...props} /> : null
}

function ConfirmDialog({ kind, id, name, onOpenChange, onDeleted }: Omit<Props, 'open'>) {
  const impact = useDeleteImpact(kind, id)
  const del = useDelete(kind)
  const returnFocus = useReturnFocus()
  const message = impact.data
    ? deleteMessage(kind, name, impact.data)
    : { title: `Delete ${name}?`, text: '' }
  const text = impact.isError
    ? 'Could not check what this affects. Anything linked to it may change.'
    : impact.data
      ? message.text
      : 'Checking what this affects...'

  const confirm = () =>
    del.mutate(id, {
      onSuccess: () => {
        toast.success(`${name} deleted`)
        onOpenChange(false)
        onDeleted?.()
      },
      onError: (err) => toast.error(err.message),
    })

  return (
    <AlertDialog.Root open onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content className="dlg" onCloseAutoFocus={returnFocus}>
          <div className="dlg-head">
            <AlertDialog.Title className="dlg-title">{message.title}</AlertDialog.Title>
          </div>
          <div className="dlg-body">
            <AlertDialog.Description className="dlg-text">{text}</AlertDialog.Description>
          </div>
          <div className="dlg-foot">
            <AlertDialog.Cancel className="btn sec">Cancel</AlertDialog.Cancel>
            <button
              type="button"
              className="btn danger"
              disabled={(!impact.data && !impact.isError) || del.isPending}
              onClick={confirm}
            >
              {del.isPending ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
