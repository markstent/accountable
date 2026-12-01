import { describe, expect, it } from 'vitest'
import { validateActivity, validateContact, validateDeal, validateOrganization } from './validation'

describe('names', () => {
  it('are required and trimmed', () => {
    for (const validate of [validateOrganization, validateContact, validateDeal]) {
      expect(validate({ name: '', probability: 10 }).name).toBe('Enter a name')
      expect(validate({ name: '   ', probability: 10 }).name).toBe('Enter a name')
      expect(validate({ name: ' Acme ', probability: 10 }).name).toBeUndefined()
    }
  })
})

describe('website', () => {
  it.each(['example.com', 'www.example.com', 'https://example.com/path', ''])(
    'accepts %j',
    (website) => {
      expect(validateOrganization({ name: 'A', website })).toEqual({})
    },
  )
  it.each(['not a site', 'http://', 'example'])('rejects %j', (website) => {
    expect(validateOrganization({ name: 'A', website }).website).toBe(
      'Enter a web address like example.com',
    )
  })
})

describe('email', () => {
  it.each(['a@b.co', '', null])('accepts %j', (email) => {
    expect(validateContact({ name: 'A', email })).toEqual({})
  })
  it.each(['nope', 'a@b', 'a b@c.com'])('rejects %j', (email) => {
    expect(validateContact({ name: 'A', email }).email).toBe('Enter an email like name@example.com')
  })
})

describe('deal', () => {
  const ok = { name: 'A', probability: '50' }
  it('accepts 0 or more whole dollars, or none', () => {
    expect(validateDeal({ ...ok, value_cents: 0 })).toEqual({})
    expect(validateDeal({ ...ok, value_cents: 4850000 })).toEqual({})
    expect(validateDeal({ ...ok, value_cents: null })).toEqual({})
  })
  it('rejects negative or fractional dollars', () => {
    const msg = 'Enter a whole dollar amount of 0 or more'
    expect(validateDeal({ ...ok, value_cents: -100 }).value_cents).toBe(msg)
    expect(validateDeal({ ...ok, value_cents: 150 }).value_cents).toBe(msg)
  })
  it('keeps probability between 0 and 100', () => {
    for (const p of ['0', '100', '37', 75])
      expect(validateDeal({ name: 'A', probability: p })).toEqual({})
    for (const p of ['-1', '101', '12.5', 'abc', '', null]) {
      expect(validateDeal({ name: 'A', probability: p }).probability).toBe(
        'Enter a number from 0 to 100',
      )
    }
  })
})

describe('activity', () => {
  it('needs a description for notes, calls and emails', () => {
    for (const type of ['note', 'call', 'email']) {
      expect(validateActivity({ type, description: '  ' }).description).toBe('Enter a description')
      expect(validateActivity({ type, description: 'Spoke' })).toEqual({})
    }
    expect(validateActivity({ type: 'stage_change', description: '' })).toEqual({})
  })
})
