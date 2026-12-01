import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from './App'
import { dashboard, page } from './test-data'
import { fakeApi } from './test-utils'

// The router is created once, when App is imported, so one test walks through the routes.
describe('App routes', () => {
  it('opens the dashboard, follows the top bar, and shows not found for a bad address', async () => {
    fakeApi({ 'GET /dashboard': dashboard(), 'GET /deals': page([]) })
    window.history.pushState({}, '', '/')
    render(
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>,
    )
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Main' })
    await userEvent.click(within(nav).getByRole('link', { name: 'Deals' }))
    expect(await screen.findByRole('heading', { name: 'Deals' })).toBeInTheDocument()

    window.history.pushState({}, '', '/nowhere')
    window.dispatchEvent(new PopStateEvent('popstate'))
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
