import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, CheckIcon } from '@phosphor-icons/react'

type Group = { group: string; names: string[] }

/** Phần của nút cuối được lộ ra ở mép phải: đủ để thấy là còn nữa, nhưng vẫn trông như bị cắt. */
const PEEK_MIN = 0.25,
  PEEK_MAX = 0.65,
  /** mỗi nút nới tối đa chừng này px, để không thành quá rộng trên điện thoại */ MAX_EXTRA = 24

/** Hàng danh mục kéo ngang. Khi không đủ chỗ thì mép mờ dần, có mũi tên cho chuột và nút mở danh sách đầy đủ. */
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
  const [open, setOpen] = useState(false)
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
        ends = [...box.current!.children].slice(1).filter((c) => !c.matches('.catall')) as HTMLElement[],
        spare = box.current!.clientWidth - ends.reduce((n, c) => n + c.offsetWidth + 8, 0),
        isOver = last.offsetLeft + last.offsetWidth > spare + 4
      setOver(isOver)
      if (isOver) {
        // Nới đều các nút một chút để mép phải luôn rơi vào giữa một nút, không rơi đúng khe.
        const room = el.clientWidth - parseFloat(getComputedStyle(el).getPropertyValue('--arrow'))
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

  const step = (way: 1 | -1) => row.current!.scrollBy({ left: way * row.current!.clientWidth * 0.7 })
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
        {more.left && (
          <Button variant="outline" size="icon-sm" tabIndex={-1} aria-label="Danh mục trước" onClick={() => step(-1)}>
            <CaretLeftIcon size={14} />
          </Button>
        )}
        {more.right && (
          <Button
            variant="outline"
            size="icon-sm"
            className="right-0"
            tabIndex={-1}
            aria-label="Danh mục tiếp theo"
            onClick={() => step(1)}
          >
            <CaretRightIcon size={14} />
          </Button>
        )}
      </div>
      {over && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              className="catall"
              title="Xem mọi danh mục"
              aria-label={`Xem cả ${names.length - 1} danh mục`}
            >
              <CaretDownIcon size={14} />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="catlist" aria-label="Mọi danh mục">
            {[{ group: '', names: ['all'] }, ...groups].map((g) => (
              <div key={g.group} role="group" aria-label={g.group || undefined}>
                {g.group && <div className="text-meta text-muted-foreground">{g.group}</div>}
                {g.names.map((x) => (
                  <Button
                    key={x}
                    variant="ghost"
                    aria-pressed={x === value}
                    onClick={() => {
                      onChange(x)
                      setOpen(false)
                    }}
                  >
                    {label(x)}
                    {x === value && <CheckIcon size={14} />}
                    <span className="count">{countOf(x)}</span>
                  </Button>
                ))}
              </div>
            ))}
          </PopoverContent>
        </Popover>
      )}
      {children}
    </div>
  )
}
