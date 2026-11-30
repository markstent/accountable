import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ApiError, type Kind, type RecordOf } from '../lib/api'
import { useCreate, useUpdate } from '../lib/queries'
import type { Errors } from '../lib/validation'

/**
 * Radix only returns focus to a Trigger, and these dialogs open from buttons elsewhere.
 * Remembers what had focus when the dialog mounted and gives it back on close.
 */
export function useReturnFocus() {
  const opener = useRef(document.activeElement as HTMLElement | null)
  return (e: Event) => {
    e.preventDefault()
    opener.current?.focus()
  }
}

export function RecordDialog({
  title,
  onOpenChange,
  onSubmit,
  saving,
  formRef,
  onInput,
  children,
}: {
  title: string
  onOpenChange: (open: boolean) => void
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  saving: boolean
  formRef?: React.Ref<HTMLFormElement>
  onInput?: (e: FormEvent<HTMLFormElement>) => void
  children: ReactNode
}) {
  const returnFocus = useReturnFocus()
  return (
    <Dialog.Root open onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dlg" aria-describedby={undefined} onCloseAutoFocus={returnFocus}>
          <form ref={formRef} onSubmit={onSubmit} onInput={onInput} noValidate>
            <div className="dlg-head">
              <Dialog.Title className="dlg-title">{title}</Dialog.Title>
            </div>
            <div className="dlg-body">{children}</div>
            <div className="dlg-foot">
              <Dialog.Close className="btn sec">Cancel</Dialog.Close>
              <button type="submit" className="btn" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
          <Dialog.Close className="icon-btn dlg-close" aria-label="Close">
            <X size={18} aria-hidden="true" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** A label, the control and the error under it. */
export function Field({
  id,
  label,
  error,
  className,
  children,
}: {
  id: string
  label: string
  error?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`field ${className ?? ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <p id={`${id}-err`} className="err">
          {error}
        </p>
      )}
    </div>
  )
}

/** Props that tie a control to its Field's error text. */
export const fieldProps = (id: string, error?: string) => ({
  id,
  name: id,
  'aria-invalid': error ? (true as const) : undefined,
  'aria-describedby': error ? `${id}-err` : undefined,
})

/**
 * The save flow all three forms share: check, send (POST or PATCH), then close with a toast.
 * Field errors from the server show under the fields, anything else goes in a toast.
 */
export function useRecordSubmit<K extends Kind>(
  kind: K,
  record: RecordOf[K] | undefined,
  label: string,
  onSaved: (saved: RecordOf[K]) => void,
) {
  const create = useCreate(kind)
  const update = useUpdate(kind)
  const [errors, setErrors] = useState<Errors>({})
  const formRef = useRef<HTMLFormElement>(null)

  // Each time a save is refused, move focus to the first invalid field.
  const [refused, setRefused] = useState(0)
  useEffect(() => {
    if (refused) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [refused])
  const fail = (found: Errors) => {
    setErrors({ ...found })
    setRefused((n) => n + 1)
  }

  const save = (found: Errors, body: Record<string, unknown>) => {
    if (Object.keys(found).length) return fail(found)
    setErrors({})
    const request = record ? update.mutateAsync({ id: record.id, body }) : create.mutateAsync(body)
    request.then(
      (saved) => {
        toast.success(`${label} saved`)
        onSaved(saved as RecordOf[K])
      },
      (err: Error) => {
        if (err instanceof ApiError && Object.keys(err.fieldErrors).length) fail(err.fieldErrors)
        else toast.error(err.message)
      },
    )
  }

  // Editing a field clears its error.
  const clearError = (e: FormEvent<HTMLFormElement>) => {
    const id = (e.target as HTMLElement).id
    setErrors((es) => {
      if (!(id in es)) return es
      const { [id]: _, ...rest } = es
      return rest
    })
  }

  return { formRef, errors, saving: create.isPending || update.isPending, save, clearError }
}
