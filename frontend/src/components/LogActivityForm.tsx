import { format } from 'date-fns'
import { useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { ApiError, type Activity } from '../lib/api'
import { useLogActivity, useUpdateActivity } from '../lib/queries'
import { validateActivity, withoutError, type Errors } from '../lib/validation'
import { Field, fieldProps } from './RecordDialog'
import { Segmented } from './Segmented'

type Type = 'note' | 'call' | 'email'
const TYPES: { value: Type; label: string }[] = [
  { value: 'note', label: 'Note' },
  { value: 'call', label: 'Call' },
  { value: 'email', label: 'Email' },
]

/** Local time to the minute, as a datetime-local input wants it. */
const now = () => format(new Date(), "yyyy-MM-dd'T'HH:mm")

type Props = {
  parentKind: 'contacts' | 'deals'
  parentId: number
  /** Set to edit this activity in place instead of logging a new one. */
  activity?: Activity
  onDone?: () => void
}

export function LogActivityForm({ parentKind, parentId, activity, onDone }: Props) {
  const uid = useId()
  const start = () => ({
    type: (activity?.type ?? 'note') as Type,
    description: activity?.description ?? '',
    when: activity ? activity.occurred_at.slice(0, 16) : now(),
    followUp: activity?.follow_up_date ?? '',
  })
  const [v, setV] = useState(start)
  const [errors, setErrors] = useState<Errors>({})
  const log = useLogActivity(parentKind, parentId)
  const update = useUpdateActivity()
  const saving = log.isPending || update.isPending
  const id = (field: string) => `${uid}-${field}`
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => {
    setV({ ...v, [k]: e.target.value })
    const key = { when: 'occurred_at', followUp: 'follow_up_date' }[k as string] ?? k
    setErrors((es) => withoutError(es, key))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validateActivity(v)
    setErrors(found)
    if (Object.keys(found).length) return
    const body = {
      type: v.type,
      description: v.description.trim(),
      occurred_at: v.when || undefined,
      follow_up_date: v.followUp || null,
    }
    const request = activity ? update.mutateAsync({ id: activity.id, body }) : log.mutateAsync(body)
    request.then(
      () => {
        toast.success(activity ? 'Activity saved' : 'Activity logged')
        if (!activity) setV(start())
        onDone?.()
      },
      (err: Error) => {
        if (err instanceof ApiError && Object.keys(err.fieldErrors).length)
          setErrors(err.fieldErrors)
        else toast.error(err.message)
      },
    )
  }

  return (
    <form
      className="log-form"
      aria-label={activity ? 'Edit activity' : 'Log activity'}
      onSubmit={submit}
      noValidate
    >
      <Segmented
        label="Type"
        value={v.type}
        options={TYPES}
        onChange={(type) => setV({ ...v, type })}
      />
      <Field id={id('description')} label="Description" error={errors.description}>
        <textarea
          className="inp"
          {...fieldProps(id('description'), errors.description)}
          value={v.description}
          onChange={set('description')}
        />
      </Field>
      <div className="log-row">
        <Field id={id('when')} label="When" error={errors.occurred_at}>
          <input
            className="inp"
            {...fieldProps(id('when'), errors.occurred_at)}
            type="datetime-local"
            value={v.when}
            onChange={set('when')}
          />
        </Field>
        <Field id={id('followUp')} label="Follow-up date" error={errors.follow_up_date}>
          <input
            className="inp"
            {...fieldProps(id('followUp'), errors.follow_up_date)}
            type="date"
            value={v.followUp}
            onChange={set('followUp')}
          />
        </Field>
        <div className="log-actions">
          {activity && (
            <button type="button" className="btn sec" onClick={onDone}>
              Cancel
            </button>
          )}
          <button type="submit" className="btn" disabled={saving}>
            {activity ? 'Save' : 'Log activity'}
          </button>
        </div>
      </div>
    </form>
  )
}
