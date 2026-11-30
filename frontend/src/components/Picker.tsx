import { ChevronsUpDown } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useEffect, useId, useRef, useState } from 'react'
import type { ContactLookup } from '../lib/api'
import { useLookup } from '../lib/queries'

export type PickerValue = { id: number; name: string }

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Searchable single select for organizations and contacts. "None" clears it. */
export function Picker({
  kind,
  value,
  onChange,
  organizationId,
  ...aria
}: {
  kind: 'organizations' | 'contacts'
  value: PickerValue | null
  onChange: (value: PickerValue | null) => void
  /** Contacts only: that organization's contacts are listed first. */
  organizationId?: number
  id: string
  name?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}) {
  const listId = useId()
  const anchor = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [cursor, setCursor] = useState<number | null>(null)
  const q = useDebounced(text, 200)
  const lookup = useLookup(
    kind,
    { q, ...(kind === 'contacts' && organizationId ? { organization_id: organizationId } : {}) },
    open,
  )

  const options: { id: number | null; name: string; sub: string | null }[] = [
    { id: null, name: 'None', sub: null },
    ...(lookup.data ?? []).map((o) => ({
      id: o.id,
      name: o.name,
      sub: (o as Partial<ContactLookup>).organization_name ?? null,
    })),
  ]
  const active = cursor ?? (text && options.length > 1 ? 1 : -1)
  const optionId = (i: number) => `${listId}-${i}`

  useEffect(() => {
    if (open && active >= 0) document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' })
  })

  const close = () => {
    setOpen(false)
    setText('')
    setCursor(null)
  }
  const choose = (i: number) => {
    const o = options[i]
    onChange(o.id === null ? null : { id: o.id, name: o.name })
    close()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      setCursor(Math.min(options.length - 1, Math.max(0, active + step)))
    } else if (e.key === 'Enter' && open) {
      e.preventDefault()
      if (active >= 0) choose(active)
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation()
      close()
    } else if (e.key === 'Tab') {
      close()
    }
  }

  return (
    <Popover.Root open={open}>
      <Popover.Anchor asChild>
        <div className="pk" ref={anchor}>
          <input
            {...aria}
            className="inp"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
            autoComplete="off"
            value={open ? text : (value?.name ?? '')}
            placeholder={open ? (value?.name ?? 'Search') : 'None'}
            onClick={() => setOpen(true)}
            onChange={(e) => {
              setText(e.target.value)
              setCursor(null)
              setOpen(true)
            }}
            onBlur={close}
            onKeyDown={onKeyDown}
          />
          <ChevronsUpDown className="pk-toggle" size={15} aria-hidden="true" />
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          asChild
          align="start"
          sideOffset={4}
          collisionPadding={8}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            if (anchor.current?.contains(e.target as Node)) e.preventDefault()
          }}
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            close()
          }}
        >
          <ul id={listId} role="listbox" aria-label={kind === 'contacts' ? 'Contacts' : 'Organizations'} className="pk-list">
            {options.map((o, i) => (
              <li
                key={o.id ?? 'none'}
                id={optionId(i)}
                role="option"
                aria-selected={(o.id ?? null) === (value?.id ?? null)}
                data-active={i === active}
                className="pk-opt"
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => setCursor(i)}
                onClick={() => choose(i)}
              >
                <span className={o.id === null ? 'muted' : undefined}>{o.name}</span>
                {o.sub && <small>{o.sub}</small>}
              </li>
            ))}
            {lookup.isLoading && (
              <li role="presentation" className="pk-msg">
                Loading...
              </li>
            )}
            {lookup.data?.length === 0 && (
              <li role="presentation" className="pk-msg">
                No matches
              </li>
            )}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
