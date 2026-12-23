import { type ComponentType, useEffect, useState } from 'react'
import { PlusIcon } from '@phosphor-icons/react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command'
import { matches, plain } from '@/lib/utils'
import { STATUS, totalOf } from './shop'
import { type Book, type Item, byDate, millions, shortDate } from './data'

type Props = {
  open: boolean
  onOpenChange: (o: boolean) => void
  book: Book
  onPick: (id: string) => void
  onAdd: () => void
  onOrder: () => void
  views: { id: string; label: string; Icon: ComponentType }[]
}

/** Dòng bắt đầu bằng chữ đang gõ đứng trước, dòng chỉ chứa chữ đó đứng sau. */
export const rank = (value: string, query: string) =>
  !matches(value, query) ? 0 : plain(value).startsWith(plain(query).trim()) ? 1 : 0.5

/** Tìm nhanh bằng Ctrl K hoặc ⌘K: mở trang, tạo đơn, hoặc nhảy tới một đơn, sản phẩm, khoản thu chi bất kỳ. */
export function QuickFind({ open, onOpenChange, book, views, onPick, onAdd, onOrder }: Props) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey)) return
      e.preventDefault()
      if (open || !document.querySelector('[role=dialog]')) onOpenChange(!open)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [open, onOpenChange])
  const { items } = book
  const [query, setQuery] = useState('')
  /** Chưa gõ gì thì chỉ hiện vài dòng đầu mỗi nhóm cho nhẹ. */
  const some = <T,>(list: T[]) => (query.trim() ? list : list.slice(0, 5))
  const run = (fn: () => void) => () => {
    onOpenChange(false)
    setQuery('')
    fn()
  }
  const group = (title: string, list: Item[]) =>
    list.length > 0 && (
      <CommandGroup heading={title}>
        {some(list).map((t) => (
          <CommandItem
            key={t.id}
            value={`${t.name} ${t.category} ${shortDate(t.date)} ${t.id}`}
            onSelect={run(() => onPick(t.id))}
          >
            <span className="w-12 shrink-0 text-muted-foreground">{shortDate(t.date)}</span>
            {t.name}
            <CommandShortcut className="text-sm tracking-normal">
              {t.kind === 'in' ? '+' : '−'}
              {millions(t.amount)}
            </CommandShortcut>
          </CommandItem>
        ))}
      </CommandGroup>
    )
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Tìm nhanh"
      description="Tìm đơn hàng, sản phẩm, khoản thu chi hoặc mở một trang"
      showCloseButton={false}
      filter={rank}
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Tìm đơn, sản phẩm, khách, khoản thu chi"
        className="text-base"
      />
      <CommandList className="max-h-[min(420px,60dvh)]">
        <CommandEmpty>Không tìm thấy gì. Thử mã đơn, tên khách hoặc tên sản phẩm.</CommandEmpty>
        <CommandGroup heading="Đi tới">
          <CommandItem onSelect={run(onOrder)}>
            <PlusIcon />
            Tạo đơn
          </CommandItem>
          <CommandItem onSelect={run(onAdd)}>
            <PlusIcon />
            Thêm khoản
          </CommandItem>
          {views.map(({ id, label, Icon }) => (
            <CommandItem
              key={id}
              onSelect={run(() => {
                location.hash = id
              })}
            >
              <Icon />
              {label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Sản phẩm">
          {some(book.products).map((p) => (
            <CommandItem key={p.id} value={`${p.name} ${p.sku} ${p.id}`} onSelect={run(() => onPick(p.id))}>
              <span className="w-12 shrink-0 text-muted-foreground">{p.sku}</span>
              {p.name}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Đơn hàng">
          {some(book.orders).map((o) => (
            <CommandItem key={o.id} value={`${o.code} ${o.customer} ${o.channel}`} onSelect={run(() => onPick(o.id))}>
              <span className="w-16 shrink-0 text-muted-foreground">{o.code}</span>
              {o.customer}
              <CommandShortcut className="text-sm tracking-normal">
                {STATUS[o.status].label}, {millions(totalOf(o.lines))}
              </CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Khách hàng">
          {some(book.customers).map((c) => (
            <CommandItem
              key={c.id}
              value={`${c.name} ${c.phone.replace(/ /g, '')} ${c.id}`}
              onSelect={run(() => onPick(c.id))}
            >
              {c.name}
              <CommandShortcut className="text-sm tracking-normal">{c.place}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Nhà cung cấp">
          {some(book.suppliers).map((x) => (
            <CommandItem key={x.id} value={`${x.name} ${x.id}`} onSelect={run(() => onPick(x.id))}>
              {x.name}
            </CommandItem>
          ))}
          {some(book.purchases).map((o) => (
            <CommandItem key={o.id} value={`${o.code} đơn nhập`} onSelect={run(() => onPick(o.id))}>
              Đơn nhập {o.code}
            </CommandItem>
          ))}
        </CommandGroup>
        {group('Thu chi đang chờ', items.filter((t) => !t.done).sort(byDate))}
        {group(
          'Thu chi đã xong',
          items.filter((t) => t.done).sort((a, b) => byDate(b, a)),
        )}
      </CommandList>
    </CommandDialog>
  )
}
