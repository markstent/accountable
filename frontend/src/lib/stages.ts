import type { Stage } from './api'

export type StageInfo = {
  key: Stage
  label: string
  probability: number
  color: string
  ink: string
  open: boolean
}

// Decision 1: four Cerulean tints that darken as a deal moves on, Won Sea Green,
// Lost muted grey. Raspberry means "alert" and is never a stage colour.
const MIDNIGHT = 'var(--on-light)'
const WHITE = 'var(--on-fill)'

export const STAGES: StageInfo[] = [
  { key: 'new', label: 'New', probability: 10, color: 'var(--s-new)', ink: MIDNIGHT, open: true },
  {
    key: 'qualified',
    label: 'Qualified',
    probability: 25,
    color: 'var(--s-qual)',
    ink: MIDNIGHT,
    open: true,
  },
  {
    key: 'proposal',
    label: 'Proposal',
    probability: 50,
    color: 'var(--s-prop)',
    ink: WHITE,
    open: true,
  },
  {
    key: 'negotiation',
    label: 'Negotiation',
    probability: 75,
    color: 'var(--s-neg)',
    ink: WHITE,
    open: true,
  },
  { key: 'won', label: 'Won', probability: 100, color: 'var(--s-won)', ink: MIDNIGHT, open: false },
  {
    key: 'lost',
    label: 'Lost',
    probability: 0,
    color: 'var(--s-lost)',
    ink: MIDNIGHT,
    open: false,
  },
]

export const stage = (key: Stage): StageInfo => STAGES.find((s) => s.key === key)!
export const OPEN_STAGES = STAGES.filter((s) => s.open)
export const usualProbability = (key: Stage) => stage(key).probability
