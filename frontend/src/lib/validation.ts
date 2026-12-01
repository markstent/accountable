// Mirrors the backend's rules (backend/app/schemas.py) so errors show before saving.
export type Errors = Record<string, string>

const WEBSITE = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([/?#]\S*)?$/i
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const blank = (v: string | null | undefined) => v === undefined || v === null || v.trim() === ''

export const withoutError = (errors: Errors, key: string): Errors =>
  Object.fromEntries(Object.entries(errors).filter(([k]) => k !== key))

function name(v: { name?: string }, errors: Errors) {
  if (blank(v.name)) errors.name = 'Enter a name'
}

export function validateOrganization(v: { name?: string; website?: string | null }): Errors {
  const errors: Errors = {}
  name(v, errors)
  if (!blank(v.website) && !WEBSITE.test(v.website!.trim())) {
    errors.website = 'Enter a web address like example.com'
  }
  return errors
}

export function validateContact(v: { name?: string; email?: string | null }): Errors {
  const errors: Errors = {}
  name(v, errors)
  if (!blank(v.email) && !EMAIL.test(v.email!.trim())) {
    errors.email = 'Enter an email like name@example.com'
  }
  return errors
}

/** value_cents may be null (left empty, saved as 0); probability is the number input's text. */
export function validateDeal(v: {
  name?: string
  value_cents?: number | null
  probability?: string | number | null
}): Errors {
  const errors: Errors = {}
  name(v, errors)
  if (v.value_cents != null && !(Number.isInteger(v.value_cents / 100) && v.value_cents >= 0)) {
    errors.value_cents = 'Enter a whole dollar amount of 0 or more'
  }
  const p = typeof v.probability === 'string' ? v.probability.trim() : v.probability
  if (p === '' || p == null || !/^\d+$/.test(String(p)) || Number(p) > 100) {
    errors.probability = 'Enter a number from 0 to 100'
  }
  return errors
}

export function validateActivity(v: { type?: string; description?: string }): Errors {
  const errors: Errors = {}
  if (v.type !== 'stage_change' && blank(v.description)) errors.description = 'Enter a description'
  return errors
}
