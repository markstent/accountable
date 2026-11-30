import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { TopBar } from './TopBar'

describe('TopBar', () => {
  it('marks the current section and lists all five in the menu', async () => {
    render(
      <MemoryRouter initialEntries={['/deals/3']}>
        <TopBar />
      </MemoryRouter>,
    )
    const nav = screen.getByRole('navigation', { name: 'Main' })
    const link = (name: string) => within(nav).getByRole('link', { name })
    expect(link('Deals')).toHaveAttribute('aria-current', 'page')
    expect(link('Dashboard')).not.toHaveAttribute('aria-current')

    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    const items = await screen.findAllByRole('menuitem')
    expect(items[3]).toHaveAttribute('aria-current', 'page')
    expect(items.map((i) => i.textContent)).toEqual([
      'Dashboard',
      'Organizations',
      'Contacts',
      'Deals',
      'Pipeline',
    ])
  })
})
