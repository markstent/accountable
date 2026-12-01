import { useState, type FormEvent } from 'react'
import type { Contact, Status } from '../lib/api'
import { validateContact } from '../lib/validation'
import { Picker, type PickerValue } from './Picker'
import { Field, fieldProps, RecordDialog, useRecordSubmit } from './RecordDialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  record?: Contact
  /** For an organization picker that starts filled, pass organization_name with organization_id. */
  defaults?: Partial<Contact>
  onSaved?: (record: Contact) => void
}

const orNull = (s: string) => s.trim() || null
const STATUSES: { value: Status; label: string }[] = [
  { value: 'lead', label: 'Lead' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'customer', label: 'Customer' },
]

export function ContactForm({ open, ...props }: Props) {
  return open ? <ContactDialog {...props} /> : null
}

function initialValues(start: Partial<Contact> | undefined) {
  return {
    name: start?.name ?? '',
    email: start?.email ?? '',
    phone: start?.phone ?? '',
    job_title: start?.job_title ?? '',
    status: start?.status ?? 'lead',
  }
}

function initialOrganization(start: Partial<Contact> | undefined): PickerValue | null {
  if (!start?.organization_id) return null
  return {
    id: start.organization_id,
    name: start.organization_name ?? `Organization ${start.organization_id}`,
  }
}

function ContactDialog({ onOpenChange, record, defaults, onSaved }: Omit<Props, 'open'>) {
  const start = record ?? defaults
  const [v, setV] = useState(() => initialValues(start))
  const [organization, setOrganization] = useState(() => initialOrganization(start))
  const { formRef, errors, saving, save, clearError } = useRecordSubmit(
    'contacts',
    record,
    'Contact',
    (saved) => {
      onOpenChange(false)
      onSaved?.(saved)
    },
  )
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save(validateContact(v), {
      name: v.name.trim(),
      email: orNull(v.email),
      phone: orNull(v.phone),
      job_title: orNull(v.job_title),
      organization_id: organization?.id ?? null,
      status: v.status,
    })
  }

  return (
    <RecordDialog
      title={record ? 'Edit contact' : 'Add contact'}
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
        <Field id="email" label="Email" error={errors.email}>
          <input
            className="inp"
            {...fieldProps('email', errors.email)}
            value={v.email}
            onChange={set('email')}
            placeholder="name@example.com"
            autoComplete="off"
          />
        </Field>
        <Field id="phone" label="Phone" error={errors.phone}>
          <input
            className="inp"
            {...fieldProps('phone', errors.phone)}
            value={v.phone}
            onChange={set('phone')}
            autoComplete="off"
          />
        </Field>
        <Field id="job_title" label="Job title" error={errors.job_title}>
          <input
            className="inp"
            {...fieldProps('job_title', errors.job_title)}
            value={v.job_title}
            onChange={set('job_title')}
            autoComplete="off"
          />
        </Field>
        <Field id="status" label="Status" error={errors.status}>
          <select
            className="inp"
            {...fieldProps('status', errors.status)}
            value={v.status}
            onChange={set('status')}
          >
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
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
      </div>
    </RecordDialog>
  )
}
