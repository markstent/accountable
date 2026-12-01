import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Inbox } from 'lucide-react'
import { MemoryRouter } from 'react-router'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Deal } from '../lib/api'
import { fakeApi, renderWithApp } from '../test-utils'
import { AddDealButton } from './AddDealButton'
import { DealRow } from './DealRow'
import { EmptyState } from './EmptyState'
import { Fact, Facts } from './Facts'
import { LinkedPanel } from './LinkedPanel'
import { MoneyInput } from './MoneyInput'
import { PageHeader } from './PageHeader'
import { RecordLink } from './RecordLink'
import { Segmented } from './Segmented'
import { StagePill } from './StagePill'
import { StatusPill } from './StatusPill'

const deal: Deal = {
  id: 7,
  name: 'Big rollout',
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: 'proposal',
  value_cents: 4_850_000,
  probability: 50,
  expected_cents: 2_425_000,
  close_date: '2026-11-27',
  is_late: false,
  position: 0,
  created_at: '2026-01-01T00:00:00',
  updated_at: '2026-01-01T00:00:00',
}

describe('EmptyState', () => {
  it('shows the title, text and action', () => {
    render(
      <EmptyState icon={Inbox} title="Nothing here" text="Add one" action={<button>Go</button>} />,
    )
    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument()
    expect(screen.getByText('Add one')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument()
  })

  it('leaves out the text when there is none', () => {
    render(<EmptyState icon={Inbox} title="Nothing here" />)
    expect(screen.queryByText('Add one')).not.toBeInTheDocument()
  })
})

describe('Facts', () => {
  it('shows a dash for an empty value', () => {
    render(
      <Facts stacked>
        <Fact label="Website">{null}</Fact>
        <Fact label="Notes" wide pre>
          Hello
        </Fact>
        <Fact label="Industry" fit>
          Retail
        </Fact>
      </Facts>,
    )
    expect(screen.getByText('Website').nextElementSibling).toHaveTextContent('-')
    expect(screen.getByText('Notes').nextElementSibling).toHaveTextContent('Hello')
    expect(screen.getByText('Industry').nextElementSibling).toHaveTextContent('Retail')
  })

  it('renders unstacked facts', () => {
    const { container } = render(
      <Facts>
        <Fact label="A">b</Fact>
      </Facts>,
    )
    expect(container.querySelector('dl')).not.toHaveClass('stacked')
  })
})

describe('LinkedPanel', () => {
  it('lists children, shows the count and adds', async () => {
    const onAdd = vi.fn()
    render(
      <LinkedPanel title="Deals" total={1200} addLabel="Add deal" onAdd={onAdd} empty="No deals">
        <li>One deal</li>
      </LinkedPanel>,
    )
    const panel = screen.getByRole('region', { name: 'Deals' })
    expect(within(panel).getByText('1,200')).toBeInTheDocument()
    expect(within(panel).getByText('One deal')).toBeInTheDocument()
    await userEvent.click(within(panel).getByRole('button', { name: 'Add deal' }))
    expect(onAdd).toHaveBeenCalledOnce()
  })

  it('shows the empty text when the total is zero', () => {
    render(
      <LinkedPanel title="Deals" total={0} addLabel="Add deal" onAdd={() => {}} empty="No deals">
        {null}
      </LinkedPanel>,
    )
    expect(screen.getByText('No deals')).toBeInTheDocument()
  })

  it('hides the count while it is unknown', () => {
    render(
      <LinkedPanel title="Deals" total={undefined} addLabel="Add" onAdd={() => {}} empty="No deals">
        <li>x</li>
      </LinkedPanel>,
    )
    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })
})

describe('MoneyInput', () => {
  function Harness({ start }: { start: number | null }) {
    const [cents, setCents] = useState(start)
    return (
      <>
        <MoneyInput id="v" value={cents} onChange={setCents} />
        <output>{String(cents)}</output>
      </>
    )
  }

  it('turns typed dollars into cents and drops other characters', async () => {
    render(<Harness start={null} />)
    const input = screen.getByRole('textbox')
    expect(input).toHaveValue('')
    await userEvent.type(input, '1,2x5')
    expect(input).toHaveValue('125')
    expect(screen.getByRole('status')).toHaveTextContent('12500')
  })

  it('shows whole dollars and clears to null', async () => {
    render(<Harness start={48_500_00} />)
    const input = screen.getByRole('textbox')
    expect(input).toHaveValue('48500')
    await userEvent.clear(input)
    expect(screen.getByRole('status')).toHaveTextContent('null')
  })
})

describe('PageHeader', () => {
  it('sets the title, crumb, subtitle and actions', () => {
    render(
      <PageHeader
        title="Deals"
        crumb={<a href="/">Back</a>}
        subtitle={<p>Sub</p>}
        actions={<button>Act</button>}
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument()
    expect(screen.getByText('Back')).toBeInTheDocument()
    expect(screen.getByText('Sub')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Act' })).toBeInTheDocument()
    expect(document.title).toBe('Deals - Accountable')
  })
})

describe('RecordLink', () => {
  const inRouter = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)

  it('links to the record', () => {
    inRouter(<RecordLink kind="contacts" id={4} name="Ana" />)
    expect(screen.getByRole('link', { name: 'Ana' })).toHaveAttribute('href', '/contacts/4')
  })

  it('shows the none text when missing', () => {
    inRouter(<RecordLink kind="contacts" id={null} name={null} none="No contact" />)
    expect(screen.getByText('No contact')).toBeInTheDocument()
  })

  it('shows nothing when missing and no none text', () => {
    const { container } = inRouter(<RecordLink kind="contacts" id={null} name={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('Segmented', () => {
  it('marks the chosen option and reports a change', async () => {
    const onChange = vi.fn()
    render(
      <Segmented
        label="Type"
        value="a"
        options={[
          { value: 'a', label: 'A', count: 1200 },
          { value: 'b', label: 'B' },
        ]}
        onChange={onChange}
      />,
    )
    expect(screen.getByRole('button', { name: /^A/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('1,200')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'B' }))
    expect(onChange).toHaveBeenCalledWith('b')
  })
})

describe('pills', () => {
  it('names the stage', () => {
    render(<StagePill stage="negotiation" />)
    expect(screen.getByText('Negotiation')).toBeInTheDocument()
  })

  it.each([
    ['lead', 'Lead'],
    ['qualified', 'Qualified'],
    ['customer', 'Customer'],
  ] as const)('names the %s status', (status, label) => {
    render(<StatusPill status={status} />)
    expect(screen.getByText(label)).toBeInTheDocument()
  })
})

describe('DealRow', () => {
  const row = (d: Deal) =>
    render(
      <MemoryRouter>
        <ul>
          <DealRow d={d} />
        </ul>
      </MemoryRouter>,
    )

  it('shows the deal with its close date', () => {
    row(deal)
    expect(screen.getByRole('link', { name: 'Big rollout' })).toHaveAttribute('href', '/deals/7')
    expect(screen.getByText('$48,500')).toBeInTheDocument()
    expect(screen.getByText('27 Nov 2026')).toBeInTheDocument()
    expect(screen.queryByText('Late')).not.toBeInTheDocument()
  })

  it('flags a late deal', () => {
    row({ ...deal, is_late: true })
    expect(screen.getByText('Late')).toBeInTheDocument()
  })

  it('leaves out the date when there is none', () => {
    row({ ...deal, close_date: null })
    expect(screen.queryByText('27 Nov 2026')).not.toBeInTheDocument()
  })
})

describe('AddDealButton', () => {
  it('opens the deal form', async () => {
    fakeApi({ 'GET /lookups/organizations': [], 'GET /lookups/contacts': [] })
    renderWithApp(<AddDealButton />)
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
  })
})
