import { type ReactNode, useEffect, useRef } from 'react'

export type Chip = { id: string; label: ReactNode; count?: number }

/** Hàng thẻ chọn một. `scroll` thì vuốt ngang và dính dưới thanh đầu, không thì tự xuống dòng (dùng trong bảng lọc). */
export function Chips({
  label,
  items,
  value,
  onChange,
  scroll,
}: {
  label: string
  items: Chip[]
  value: string
  onChange: (id: string) => void
  scroll?: boolean
}) {
  const row = useRef<HTMLDivElement>(null)
  // Kéo thẻ đang chọn vào giữa tầm nhìn.
  useEffect(() => {
    const box = row.current,
      on = box?.querySelector<HTMLElement>('[aria-checked=true]')
    if (scroll && box && on) box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2 })
  }, [value, scroll])
  const step = (by: number) => {
    const next = items[(items.findIndex((x) => x.id === value) + by + items.length) % items.length]
    onChange(next.id)
    requestAnimationFrame(() => row.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus())
  }
  return (
    <div
      ref={row}
      className="m-chips"
      data-scroll={scroll ? '' : undefined}
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
        if (!by) return
        e.preventDefault()
        step(by)
      }}
    >
      {items.map((x) => (
        <button
          key={x.id}
          type="button"
          role="radio"
          aria-checked={x.id === value}
          tabIndex={x.id === value ? 0 : -1}
          onClick={() => onChange(x.id)}
        >
          {x.label}
          {x.count !== undefined && <span className="m-chip-count">{x.count}</span>}
        </button>
      ))}
    </div>
  )
}
