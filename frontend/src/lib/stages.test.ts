import { describe, expect, it } from 'vitest'
import { OPEN_STAGES, STAGES, usualProbability } from './stages'

describe('stages', () => {
  it('are in pipeline order', () => {
    expect(STAGES.map((s) => s.key)).toEqual([
      'new',
      'qualified',
      'proposal',
      'negotiation',
      'won',
      'lost',
    ])
    expect(OPEN_STAGES.map((s) => s.key)).toEqual(['new', 'qualified', 'proposal', 'negotiation'])
  })
  it('have the usual probabilities', () => {
    expect(STAGES.map((s) => usualProbability(s.key))).toEqual([10, 25, 50, 75, 100, 0])
  })
  it('follow Decision 1: Cerulean tints, Sea Green for Won, grey for Lost', () => {
    expect(STAGES.map((s) => s.color)).toEqual([
      'var(--s-new)',
      'var(--s-qual)',
      'var(--s-prop)',
      'var(--s-neg)',
      'var(--s-won)',
      'var(--s-lost)',
    ])
  })
  it('take every fill and ink from tokens, white on Proposal and Negotiation, Midnight on the rest', () => {
    for (const s of STAGES) {
      expect(s.color).toMatch(/^var\(--s-[a-z]+\)$/)
      expect(s.ink).toMatch(/^var\(--on-(fill|light)\)$/)
    }
    expect(STAGES.filter((s) => s.ink === 'var(--on-fill)').map((s) => s.key)).toEqual([
      'proposal',
      'negotiation',
    ])
  })
  it('never use Raspberry', () => {
    for (const s of STAGES) expect(`${s.color} ${s.ink}`).not.toMatch(/alert|raspberry|EF476F/i)
  })
})
