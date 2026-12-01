import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithApp } from '../test-utils'
import { NotFound } from './NotFound'

describe('NotFound', () => {
  it('says the page is missing and links home', () => {
    renderWithApp(<NotFound />, { route: '/nowhere' })
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the dashboard' })).toHaveAttribute('href', '/')
  })
})
