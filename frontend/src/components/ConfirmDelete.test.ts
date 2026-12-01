import { describe, expect, it } from 'vitest'
import { deleteMessage } from './ConfirmDelete'

describe('deleteMessage', () => {
  it('words an organization', () => {
    expect(
      deleteMessage('organizations', 'Northwind Logistics', { contacts: 4, deals: 3 }),
    ).toEqual({
      title: 'Delete Northwind Logistics?',
      text: 'Its 4 contacts and 3 deals will stay, with no organization.',
    })
    expect(deleteMessage('organizations', 'A', { contacts: 1, deals: 1 }).text).toBe(
      'Its 1 contact and 1 deal will stay, with no organization.',
    )
    expect(deleteMessage('organizations', 'A', { contacts: 2, deals: 0 }).text).toBe(
      'Its 2 contacts will stay, with no organization.',
    )
    expect(deleteMessage('organizations', 'A', { contacts: 0, deals: 1 }).text).toBe(
      'Its 1 deal will stay, with no organization.',
    )
    expect(deleteMessage('organizations', 'A', { contacts: 0, deals: 0 }).text).toBe(
      'It has no contacts or deals.',
    )
  })

  it('words a contact', () => {
    expect(deleteMessage('contacts', 'Ana', { deals: 2, activities: 5 })).toEqual({
      title: 'Delete Ana?',
      text: 'Its 2 deals will stay, with no main contact. Its 5 activities will be deleted.',
    })
    expect(deleteMessage('contacts', 'Ana', { deals: 1, activities: 0 }).text).toBe(
      'Its 1 deal will stay, with no main contact.',
    )
    expect(deleteMessage('contacts', 'Ana', { deals: 0, activities: 1 }).text).toBe(
      'Its 1 activity will be deleted.',
    )
    expect(deleteMessage('contacts', 'Ana', { deals: 0, activities: 0 }).text).toBe(
      'It has no deals or activities.',
    )
  })

  it('words a deal', () => {
    expect(deleteMessage('deals', 'Website redesign', { activities: 6 })).toEqual({
      title: 'Delete Website redesign?',
      text: 'Its 6 activities will be deleted, including stage changes.',
    })
    expect(deleteMessage('deals', 'X', { activities: 1 }).text).toBe(
      'Its 1 activity will be deleted, including stage changes.',
    )
    expect(deleteMessage('deals', 'X', { activities: 0 }).text).toBe('It has no activities.')
  })
})
