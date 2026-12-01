import { useState, type FormEvent } from 'react'
import type { Deal, Stage } from '../lib/api'
import { STAGES, usualProbability } from '../lib/stages'
import { validateDeal } from '../lib/validation'
import { MoneyInput } from './MoneyInput'
import { Picker, type PickerValue } from './Picker'
import { Field, fieldProps, RecordDialog, useRecordSubmit } from './RecordDialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  record?: Deal
  /** For pickers that start filled, pass the names with the ids (organization_name, contact_name). */
  defaults?: Partial<Deal>
  onSaved?: (record: Deal) => void
}

const picked = (
  id: number | null | undefined,
  name: string | null | undefined,
  kind: string,
): PickerValue | null => (id ? { id, name: name ?? `${kind} ${id}` } : null)

function initialValues(start: Partial<Deal> | undefined) {
  const stage = start?.stage ?? 'new'
  return {
    name: start?.name ?? '',
    stage,
    value_cents: start?.value_cents ?? null,
    probability: String(start?.probability ?? usualProbability(stage)),
    close_date: start?.close_date ?? '',
  }
}

export function DealForm({ open, ...props }: Props) {
  return open ? <DealDialog {...props} /> : null
}

function DealDialog({ onOpenChange, record, defaults, onSaved }: Omit<Props, 'open'>) {
  const start = record ?? defaults
  const [v, setV] = useState(() => initialValues(start))
  const [organization, setOrganization] = useState(() =>
    picked(start?.organization_id, start?.organization_name, 'Organization'),
  )
  const [contact, setContact] = useState(() =>
    picked(start?.contact_id, start?.contact_name, 'Contact'),
  )
  const { formRef, errors, saving, save, clearError } = useRecordSubmit(
    'deals',
    record,
    'Deal',
    (saved) => {
      onOpenChange(false)
      onSaved?.(saved)
    },
  )
  const set = (k: 'name' | 'probability' | 'close_date') => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save(validateDeal(v), {
      name: v.name.trim(),
      organization_id: organization?.id ?? null,
      contact_id: contact?.id ?? null,
      stage: v.stage,
      value_cents: v.value_cents ?? 0,
      probability: Number(v.probability),
      close_date: v.close_date || null,
    })
  }

  return (
    <RecordDialog
      title={record ? 'Edit deal' : 'Add deal'}
      onOpenChange={onOpenChange}
      onSubmit={submit}
      saving={saving}
      formRef={formRef}
      onInput={clearError}
    >
      <div className="form-grid two">
        <Field id="name" label="Name" error={errors.name} className="full">
          <input
            className="inp"
            {...fieldProps('name', errors.name)}
            value={v.name}
            onChange={set('name')}
            autoComplete="off"
          />
        </Field>
        <Field
          id="organization_id"
          label="Organization"
          error={errors.organization_id}
          className="full"
        >
          <Picker
            kind="organizations"
            value={organization}
            onChange={setOrganization}
            {...fieldProps('organization_id', errors.organization_id)}
          />
        </Field>
        <Field id="contact_id" label="Main contact" error={errors.contact_id} className="full">
          <Picker
            kind="contacts"
            value={contact}
            onChange={setContact}
            organizationId={organization?.id}
            {...fieldProps('contact_id', errors.contact_id)}
          />
        </Field>
        <Field id="stage" label="Stage" error={errors.stage}>
          <select
            className="inp"
            {...fieldProps('stage', errors.stage)}
            value={v.stage}
            onChange={(e) => {
              const next = e.target.value as Stage
              setV({ ...v, stage: next, probability: String(usualProbability(next)) })
            }}
          >
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="probability" label="Probability" error={errors.probability}>
          <div className="affix">
            <input
              {...fieldProps('probability', errors.probability)}
              type="number"
              min={0}
              max={100}
              step={1}
              value={v.probability}
              onChange={set('probability')}
            />
            <span aria-hidden="true">%</span>
          </div>
        </Field>
        <Field id="value_cents" label="Value" error={errors.value_cents}>
          <MoneyInput
            value={v.value_cents}
            onChange={(value_cents) => setV({ ...v, value_cents })}
            {...fieldProps('value_cents', errors.value_cents)}
          />
        </Field>
        <Field id="close_date" label="Close date" error={errors.close_date}>
          <input
            className="inp"
            {...fieldProps('close_date', errors.close_date)}
            type="date"
            value={v.close_date}
            onChange={set('close_date')}
          />
        </Field>
      </div>
    </RecordDialog>
  )
}
