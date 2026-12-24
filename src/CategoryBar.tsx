import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type Group = { group: string; names: string[] }

/** Phần của nút cuối được lộ ra ở mép phải: đủ để thấy là còn nữa, nhưng vẫn trông như bị cắt. */
const PEEK_MIN = 0.25,
  PEEK_MAX = 0.65,
  /** mỗi nút nới tối đa chừng này px, để không thành quá rộng trên điện thoại */ MAX_EXTRA = 24

/** Hàng danh mục kéo ngang. Khi không đủ chỗ thì nút ở mép mờ dần để báo còn nữa.
    Ngón tay vuốt được sẵn; chuột thì giữ và kéo, hoặc lăn bánh xe khi trỏ vào hàng. */
export function CategoryBar({
  groups,
  value,
  onChange,
  countOf,
  children,
}: {
  groups: Group[]
  value: string
  onChange: (category: string) => void
  countOf: (category: string) => number
  /** nút đứng yên ở cuối hàng */ children?: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null),
    row = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  const [more, setMore] = useState({ left: false, right: false })
  const names = ['all', ...groups.flatMap((g) => g.names)],
    label = (x: string) => (x === 'all' ? 'Tất cả' : x),
    shown = names.map((x) => `${label(x)} ${countOf(x)}`).join('|')

  const look = () => {
    const el = row.current!,
      left = el.scrollLeft > 4,
      right = el.scrollLeft < el.scrollWidth - el.clientWidth - 4
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }))
  }

  useLayoutEffect(() => {
    const el = row.current!
    const fit = () => {
      el.style.setProperty('--extra', '0px')
      const chips = [...el.children] as HTMLElement[],
        last = chips[chips.length - 1],
        room = el.clientWidth,
        isOver = last.offsetLeft + last.offsetWidth > room
      setOver(isOver)
      if (isOver) {
        // Nới đều các nút một chút để mép phải luôn rơi vào giữa một nút, không rơi đúng khe.
        const i = chips.findLastIndex((c) => (room - c.offsetLeft) / c.offsetWidth >= PEEK_MIN)
        if (i > 0) {
          const extra = (room - chips[i].offsetLeft - PEEK_MAX * chips[i].offsetWidth) / (i + PEEK_MAX)
          el.style.setProperty('--extra', `${Math.min(MAX_EXTRA, Math.max(0, extra))}px`)
        }
      }
      look()
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(box.current!)
    watch.observe(el)
    let live = true
    document.fonts.ready.then(() => live && fit())
    return () => {
      live = false
      watch.disconnect()
    }
  }, [shown])

  useEffect(() => {
    const el = row.current!,
      chip = el.querySelector<HTMLElement>('[data-state="on"]')
    if (chip) el.scrollTo({ left: chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2 })
  }, [value, over])

  useEffect(() => {
    const el = row.current!
    const move = (px: number) => el.scrollBy({ left: px, behavior: 'instant' })
    /** Lăn bánh xe thì hàng chạy ngang. Tới cuối hàng rồi thì trả lại cho trang cuộn. */
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      const from = el.scrollLeft
      move(e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 24 : e.deltaY)
      if (el.scrollLeft !== from) e.preventDefault()
    }
    let x: number | null = null,
      dragged = false
    const down = (e: PointerEvent) => {
      dragged = false
      if (e.pointerType === 'mouse' && e.button === 0) x = e.clientX
    }
    const drag = (e: PointerEvent) => {
      if (x === null) return
      if (!dragged) {
        if (Math.abs(e.clientX - x) < 5) return
        dragged = true
        el.setPointerCapture(e.pointerId)
        el.dataset.dragging = ''
      }
      move(x - e.clientX)
      x = e.clientX
    }
    const up = () => {
      x = null
      delete el.dataset.dragging
    }
    /** Thả chuột sau khi kéo không phải là bấm chọn danh mục. */
    const click = (e: MouseEvent) => {
      if (!dragged) return
      dragged = false
      e.preventDefault()
      e.stopPropagation()
    }
    const stop = new AbortController(),
      { signal } = stop
    el.addEventListener('wheel', wheel, { passive: false, signal })
    el.addEventListener('pointerdown', down, { signal })
    addEventListener('pointermove', drag, { signal })
    addEventListener('pointerup', up, { signal })
    addEventListener('pointercancel', up, { signal })
    el.addEventListener('click', click, { capture: true, signal })
    return () => stop.abort()
  }, [])

  return (
    <div className="cats" ref={box}>
      <div className="catrow">
        <ToggleGroup
          ref={row}
          type="single"
          spacing={2}
          aria-label="Danh mục"
          value={value}
          onValueChange={(v) => v && onChange(v)}
          onScroll={look}
          data-left={more.left || undefined}
          data-right={more.right || undefined}
        >
          {names.map((x) => (
            <ToggleGroupItem key={x} value={x} className="opt">
              {label(x)}
              <span className="count">{countOf(x)}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {children}
    </div>
  )
}
