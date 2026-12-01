import { useState, type FormEvent } from 'react'
import type { Organization } from '../lib/api'
import { useLookup } from '../lib/queries'
import { validateOrganization } from '../lib/validation'
import { Field, fieldProps, RecordDialog, useRecordSubmit } from './RecordDialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  record?: Organization
  defaults?: Partial<Organization>
  onSaved?: (record: Organization) => void
}

const orNull = (s: string) => s.trim() || null

export function OrganizationForm({ open, ...props }: Props) {
  // Mounted only while open, so every opening starts from the record or the defaults.
  return open ? <OrganizationDialog {...props} /> : null
}

function OrganizationDialog({ onOpenChange, record, defaults, onSaved }: Omit<Props, 'open'>) {
  const start = record ?? defaults
  const [v, setV] = useState({
    name: start?.name ?? '',
    website: start?.website ?? '',
    industry: start?.industry ?? '',
    notes: start?.notes ?? '',
  })
  const industries = useLookup('industries')
  const { formRef, errors, saving, save, clearError } = useRecordSubmit(
    'organizations',
    record,
    'Organization',
    (saved) => {
      onOpenChange(false)
      onSaved?.(saved)
    },
  )
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save(validateOrganization(v), {
      name: v.name.trim(),
      website: orNull(v.website),
      industry: orNull(v.industry),
      notes: orNull(v.notes),
    })
  }

  return (
    <RecordDialog
      title={record ? 'Edit organization' : 'Add organization'}
      onOpenChange={onOpenChange}
      onSubmit={submit}
      saving={saving}
      formRef={formRef}
      onInput={clearError}
    >
      <div className="form-grid">
        <Field id="name" label="Name" error={errors.name}>
          <input
            className="inp"
            {...fieldProps('name', errors.name)}
            value={v.name}
            onChange={set('name')}
            autoComplete="off"
          />
        </Field>
        <Field id="website" label="Website" error={errors.website}>
          <input
            className="inp"
            {...fieldProps('website', errors.website)}
            value={v.website}
            onChange={set('website')}
            placeholder="example.com"
            autoComplete="off"
          />
        </Field>
        <Field id="industry" label="Industry" error={errors.industry}>
          <input
            className="inp"
            {...fieldProps('industry', errors.industry)}
            value={v.industry}
            onChange={set('industry')}
            list="industry-options"
            autoComplete="off"
          />
          <datalist id="industry-options">
            {industries.data?.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </Field>
        <Field id="notes" label="Notes" error={errors.notes}>
          <textarea
            className="inp"
            {...fieldProps('notes', errors.notes)}
            value={v.notes}
            onChange={set('notes')}
          />
        </Field>
      </div>
    </RecordDialog>
  )
}
