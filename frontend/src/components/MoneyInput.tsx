/** Whole dollars in, cents out. Digits only; commas and anything else are dropped. */
export function MoneyInput({
  value,
  onChange,
  ...aria
}: {
  value: number | null
  onChange: (cents: number | null) => void
  id: string
  name?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}) {
  return (
    <div className="affix">
      <span aria-hidden="true">$</span>
      <input
        {...aria}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value === null ? '' : String(Math.round(value / 100))}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '')
          onChange(digits === '' ? null : Number(digits) * 100)
        }}
      />
      <span aria-hidden="true">USD</span>
    </div>
  )
}
