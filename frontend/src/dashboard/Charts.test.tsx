import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { months } from '../test-data'
import { RevenueChart } from './RevenueChart'
import { WonLostChart } from './WonLostChart'

const WIDTH = 600
const HEIGHT = 300

/** jsdom has no layout, so give every element a size and tell resize observers about it. */
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, WIDTH, HEIGHT),
  )
  vi.stubGlobal(
    'ResizeObserver',
    class FakeResizeObserver implements ResizeObserver {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        const contentRect = new DOMRect(0, 0, WIDTH, HEIGHT)
        this.callback([{ target, contentRect } as ResizeObserverEntry], this)
      }
      unobserve() {}
      disconnect() {}
    },
  )
})
afterEach(() => vi.restoreAllMocks())

/** The charts are keyboard accessible: focusing the plot and pressing an arrow key shows the tooltip. */
function focusChartAndStep(container: HTMLElement) {
  const plot = container.querySelector<SVGElement>('svg[tabindex="0"]')!
  fireEvent.focus(plot)
  fireEvent.keyDown(plot, { key: 'ArrowRight' })
}

describe('RevenueChart', () => {
  it('totals the year and draws the area chart', () => {
    const { container } = render(<RevenueChart months={months(1_000_000)} />)
    expect(screen.getByText('$120,000')).toBeInTheDocument()
    expect(container.querySelector('.recharts-area')).not.toBeNull()
    expect(screen.getByText('Jan')).toBeInTheDocument()
  })

  it('shows the month and its revenue when hovering the chart', () => {
    const { container } = render(<RevenueChart months={months(1_000_000)} />)
    focusChartAndStep(container)
    expect(
      screen.getByText('$10,000', { selector: '.recharts-tooltip-wrapper *' }),
    ).toBeInTheDocument()
  })

  it('says so when nothing was won', () => {
    render(<RevenueChart months={months()} />)
    expect(screen.getByText('No deals won in the last 12 months')).toBeInTheDocument()
  })
})

describe('WonLostChart', () => {
  it('draws bars and a legend', () => {
    const { container } = render(<WonLostChart months={months(0, 2, 1)} />)
    expect(screen.getByText('Won')).toBeInTheDocument()
    expect(screen.getByText('Lost')).toBeInTheDocument()
    expect(container.querySelector('.recharts-bar')).not.toBeNull()
  })

  it('shows won and lost counts when hovering the chart', () => {
    const { container } = render(<WonLostChart months={months(0, 2, 1)} />)
    focusChartAndStep(container)
    expect(
      screen.getByText(/Won 2/, { selector: '.recharts-tooltip-wrapper *' }),
    ).toBeInTheDocument()
  })

  it('says so when nothing closed', () => {
    render(<WonLostChart months={months()} />)
    expect(screen.getByText('No deals closed in the last 12 months')).toBeInTheDocument()
  })
})
