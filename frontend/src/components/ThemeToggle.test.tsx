import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { ThemeToggle } from './ThemeToggle'

afterEach(() => {
  delete document.documentElement.dataset.theme
  localStorage.clear()
})

describe('ThemeToggle', () => {
  it('starts light with a moon and switches to dark with a sun', async () => {
    const { container } = render(<ThemeToggle />)
    expect(container.querySelector('.lucide-moon')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(container.querySelector('.lucide-sun')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toHaveAttribute(
      'title',
      'Switch to light mode',
    )
  })

  it.each(['{Enter}', ' '])('toggles from the keyboard with %j and keeps focus', async (key) => {
    render(<ThemeToggle />)
    const button = screen.getByRole('button')
    await userEvent.tab()
    expect(button).toHaveFocus()
    await userEvent.keyboard(key)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(button).toHaveFocus()
    await userEvent.keyboard(key)
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(button).toHaveFocus()
  })
})
