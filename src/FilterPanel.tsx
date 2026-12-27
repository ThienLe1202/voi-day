import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Toggle } from '@/components/ui/toggle'
import { FadersHorizontalIcon, XIcon } from '@phosphor-icons/react'
import { Panel, useWide } from './Panel'
import type { Book } from './data'
import { levels } from './shop'
import { FACETS, type Facet, type Filters, NO_FILTERS, countActive, optionsOf, sizeRows, toggled } from './filters'

type Props = {
  book: Book
  filters: Filters
  onChange: (f: Filters) => void
  /** số mẫu còn lại nếu lọc theo `f` */ countOf: (f: Filters) => number
}
/** Bỏ mọi điều kiện trong bảng lọc nhưng giữ danh mục đang xem. */
const cleared = (f: Filters): Filters => ({ ...NO_FILTERS, category: f.category })

/** Nút "Bộ lọc": mở khung thả cạnh nút khi màn hình rộng, mở toàn màn hình khi hẹp. Chọn tới đâu danh sách đổi tới đó. */
export function FilterButton(props: Props) {
  const wide = useWide(),
    [open, setOpen] = useState(false),
    active = countActive(props.filters)
  const button = (
    <Button
      variant={active ? 'soft' : 'ghost'}
      className="filterbtn"
      aria-haspopup="dialog"
      aria-label={active ? `Bộ lọc, đang bật ${active}` : 'Bộ lọc'}
      onClick={wide ? undefined : () => setOpen(true)}
    >
      <FadersHorizontalIcon size={16} />
      <span className="max-[560px]:hidden">Bộ lọc</span>
      {active > 0 && <span className="tabular-nums">{active}</span>}
    </Button>
  )
  const body = <Options {...props} onDone={() => setOpen(false)} />
  return wide ? (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent align="end" className="filterpop" aria-label="Bộ lọc">
        {body}
      </PopoverContent>
    </Popover>
  ) : (
    <>
      {button}
      {open && (
        <Panel title="Bộ lọc" onClose={() => setOpen(false)}>
          {body}
        </Panel>
      )}
    </>
  )
}

function Options({ book, filters: f, onChange, countOf, onDone }: Props & { onDone: () => void }) {
  const options = optionsOf(book, f, levels(book)),
    total = countOf(f)
  const row = (key: Facet, list: string[]) => (
    <div className="optrow">
      {list.map((x) => {
        const on = f[key].includes(x)
        return (
          <Toggle
            key={x}
            className="opt"
            pressed={on}
            disabled={!on && !countOf({ ...f, [key]: [x] })}
            onPressedChange={() => onChange(toggled(f, key, x))}
          >
            {x}
          </Toggle>
        )
      })}
    </div>
  )
  return (
    <div className="filterbody">
      <div className="facets">
        <label className="flex items-center gap-2 text-sm font-medium">
          <Checkbox checked={f.near} onCheckedChange={(v) => onChange({ ...f, near: v === true })} />
          Chỉ hiện hàng còn ở cửa hàng
        </label>
        {FACETS.map(
          ([key, title]) =>
            options[key].length > 0 && (
              <div key={key} role="group" aria-label={title}>
                <div className="text-label">{title}</div>
                {key === 'sizes'
                  ? sizeRows(options.sizes).map(([name, list], _, rows) => (
                      <div key={name}>
                        {rows.length > 1 && <div className="optname">{name}</div>}
                        {row(key, list)}
                      </div>
                    ))
                  : row(key, options[key])}
              </div>
            ),
        )}
      </div>
      <div className="filterfoot">
        <Button variant="ghost" size="lg" disabled={!countActive(f)} onClick={() => onChange(cleared(f))}>
          Xoá lọc
        </Button>
        <Button size="lg" onClick={onDone}>
          {total ? `Xem ${total} mẫu` : 'Không có mẫu nào'}
        </Button>
      </div>
    </div>
  )
}

/** Các điều kiện đang bật, bấm vào để bỏ từng cái. */
export function ActiveFilters({ filters: f, onChange }: Pick<Props, 'filters' | 'onChange'>) {
  if (!countActive(f)) return null
  const drop = (name: string, next: Filters) => (
    <Button key={name} variant="secondary" size="sm" aria-label={`Bỏ lọc ${name}`} onClick={() => onChange(next)}>
      {name}
      <XIcon size={12} />
    </Button>
  )
  return (
    <div className="actives" role="group" aria-label="Đang lọc theo">
      {f.near && drop('Còn ở cửa hàng', { ...f, near: false })}
      {FACETS.flatMap(([key]) => f[key].map((x) => drop(key === 'sizes' ? `Size ${x}` : x, toggled(f, key, x))))}
      <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onChange(cleared(f))}>
        Xoá lọc
      </Button>
    </div>
  )
}
