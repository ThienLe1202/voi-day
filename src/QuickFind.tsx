import { type ComponentType, type ReactNode, useEffect, useRef, useState } from 'react'
import { PackageIcon, ReceiptIcon, SneakerIcon, TruckIcon, UserIcon } from '@phosphor-icons/react'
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
import { type Customer, type Order, type Product, STATUS, lateOrders, findVariant, totalOf } from './shop'
import { type Book, byDate, millions, shortDate } from './data'
import { loadSeen } from './kept'

type Props = {
  open: boolean
  onOpenChange: (o: boolean) => void
  book: Book
  /** đơn, khách hoặc sản phẩm đang mở, không cần gợi ý lại */ current?: string
  /** nhóm kết quả hợp với màn đang xem, đưa lên đầu */ first?: Found
  onPick: (id: string) => void
  /** các màn, tìm được theo tên */ pages: Jump[]
  /** việc hay làm, bấm là mở ngay */ actions: Jump[]
}
type Jump = { label: string; Icon: ComponentType; run: () => void }
export type Found = 'Đơn hàng' | 'Khách hàng' | 'Sản phẩm' | 'Thu chi' | 'Nhà cung cấp'
/** Một dòng kết quả. `text` là phần chữ được đem so với từ khoá. */
type Row = { id: string; text: string; Icon: ComponentType; label: ReactNode; note: ReactNode }
type Section = { title: string; unit: string; rows: Row[] }

/** Số dòng hiện sẵn của mỗi nhóm, để nhóm nhiều kết quả không đẩy các nhóm sau xuống quá xa. */
const FEW = 5
const RECENT = 6

/** Dòng bắt đầu bằng chữ đang gõ đứng trước, rồi tới dòng có từ bắt đầu bằng chữ đó ("an" ra "Đội bóng An Phát"
    trước "Phan"), dòng chỉ chứa chữ đó đứng sau. */
export const rank = (value: string, query: string) => {
  if (!matches(value, query)) return 0
  const text = plain(value),
    typed = plain(query).trim()
  if (text.startsWith(typed)) return 1
  return typed.split(/\s+/).every((word) => ` ${text}`.includes(` ${word}`)) ? 0.75 : 0.5
}

const coded = (code: string, name: string) => (
  <>
    <span className="w-14 shrink-0 text-muted-foreground">{code}</span>
    <span className="truncate">{name}</span>
  </>
)
const named = (name: string) => <span className="truncate">{name}</span>
/** Số điện thoại tìm được cả khi gõ liền lẫn gõ cách. */
const digits = (phone = '') => `${phone} ${phone.replace(/ /g, '')}`

const orderRow = (o: Order, note: ReactNode, phone?: string): Row => ({
  id: o.id,
  text: `${o.code} ${o.customer} ${o.channel} ${digits(phone)}`,
  Icon: PackageIcon,
  label: coded(o.code, o.customer),
  note,
})
const customerRow = (c: Customer): Row => ({
  id: c.id,
  text: `${c.name} ${digits(c.phone)} ${c.place}`,
  Icon: UserIcon,
  label: named(c.name),
  note: c.phone || c.place,
})
const productRow = (p: Product): Row => ({
  id: p.id,
  text: `${p.name} ${p.sku} ${p.brand} ${p.variants.map((v) => v.name).join(' ')}`,
  Icon: SneakerIcon,
  label: named(p.name),
  note: p.sku,
})

/** Lúc chưa gõ: những thứ vừa xem. Chưa xem gì thì là các đơn cần xử lý, đơn trễ hẹn rồi đơn đặt trước đứng đầu. */
function suggest(book: Book, current?: string): Section {
  const recent = loadSeen()
    .filter((id) => id !== current)
    .flatMap((id) => {
      const order = book.orders.find((o) => o.id === id),
        customer = book.customers.find((c) => c.id === id),
        product = book.products.find((p) => p.id === id)
      if (order) return [orderRow(order, STATUS[order.status].label)]
      if (customer) return [customerRow(customer)]
      return product ? [productRow(product)] : []
    })
  if (recent.length) return { title: 'Vừa xem', unit: '', rows: recent.slice(0, RECENT) }
  const late = lateOrders(book),
    todo = book.orders
      .filter((o) => (o.status === 'new' || o.status === 'pack') && o.id !== current)
      .sort((a, b) => (late.get(b.id) ?? 0) - (late.get(a.id) ?? 0) || a.date.localeCompare(b.date))
  return {
    title: 'Đơn cần xử lý',
    unit: '',
    rows: todo
      .slice(0, RECENT)
      .map((o) => orderRow(o, late.has(o.id) ? `Trễ ${late.get(o.id)} ngày` : STATUS[o.status].label)),
  }
}

/** Nơi nhận và tên hàng trong đơn. Chỉ tìm theo phần này khi đơn đứng đầu, nếu không gõ tên hàng sẽ ra toàn đơn. */
const inside = (book: Book, o: Order) =>
  [
    o.place,
    ...o.lines.map((l) => {
      const f = findVariant(book, l.variant)
      return `${f.product.name} ${f.variant.name} ${f.product.sku}`
    }),
  ].join(' ')

/** Lúc đang gõ: đơn, khách, sản phẩm, thu chi, rồi nhà cung cấp. Có `first` thì nhóm đó lên đầu. */
function search(book: Book, query: string, first?: Found): Section[] {
  const phones = new Map(book.customers.map((c) => [c.id, c.phone]))
  const all: Section[] = [
    {
      title: 'Đơn hàng',
      unit: 'đơn',
      rows: book.orders.map((o) => {
        const row = orderRow(
          o,
          <>
            {STATUS[o.status].label}
            {/* Điện thoại nhường chỗ cho tên khách. */}
            <span className="max-[560px]:hidden">, {millions(totalOf(o.lines))}</span>
          </>,
          phones.get(o.customerId ?? ''),
        )
        return first === 'Đơn hàng' ? { ...row, text: `${row.text} ${inside(book, o)}` } : row
      }),
    },
    { title: 'Khách hàng', unit: 'khách', rows: book.customers.map(customerRow) },
    { title: 'Sản phẩm', unit: 'sản phẩm', rows: book.products.map(productRow) },
    {
      title: 'Thu chi',
      unit: 'khoản',
      // Khoản đang chờ đứng trước, khoản đã xong thì mới nhất đứng trước.
      rows: [
        ...book.items.filter((t) => !t.done).sort(byDate),
        ...book.items.filter((t) => t.done).sort((a, b) => byDate(b, a)),
      ].map((t) => ({
        id: t.id,
        text: `${t.name} ${t.category} ${shortDate(t.date)}`,
        Icon: ReceiptIcon,
        label: coded(shortDate(t.date), t.name),
        note: `${t.done ? '' : 'Đang chờ, '}${t.kind === 'in' ? '+' : '−'}${millions(t.amount)}`,
      })),
    },
    {
      title: 'Nhà cung cấp',
      unit: 'dòng',
      rows: [
        ...book.suppliers.map((x) => ({
          id: x.id,
          text: `${x.name} ${digits(x.phone)}`,
          Icon: TruckIcon,
          label: named(x.name),
          note: x.phone,
        })),
        ...book.purchases.map((o) => ({
          id: o.id,
          text: `${o.code} đơn nhập ${book.suppliers.find((x) => x.id === o.supplierId)?.name ?? ''}`,
          Icon: TruckIcon,
          label: named(`Đơn nhập ${o.code}`),
          note: shortDate(o.date),
        })),
      ],
    },
  ]
  if (first) all.sort((a, b) => Number(b.title === first) - Number(a.title === first))
  return all.map((s) => ({
    ...s,
    rows: s.rows
      .map((row) => ({ row, at: rank(row.text, query) }))
      .filter((x) => x.at)
      .sort((a, b) => b.at - a.at)
      .map((x) => x.row),
  }))
}

/** Tìm nhanh bằng Ctrl K hoặc ⌘K: nhảy tới một đơn, khách, sản phẩm hoặc khoản thu chi bất kỳ. */
export function QuickFind({ open, onOpenChange, book, current, first, onPick, pages, actions }: Props) {
  const [query, setQuery] = useState('')
  /** các nhóm đã bấm xem hết */ const [full, setFull] = useState<string[]>([])
  /** dòng đang chọn bằng phím mũi tên */ const [at, setAt] = useState('')
  const list = useRef<HTMLDivElement>(null)
  // Từ khoá mới thì xem lại từ kết quả đầu tiên.
  useEffect(() => {
    list.current?.scrollTo(0, 0)
  }, [query])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey)) return
      e.preventDefault()
      if (open || !document.querySelector('[role=dialog]')) onOpenChange(!open)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [open, onOpenChange])
  // Mỗi lần mở là một lần tìm mới.
  useEffect(() => {
    if (!open) return
    setQuery('')
    setFull([])
    setAt('')
  }, [open])

  const typed = query.trim()
  const sections = !open ? [] : typed ? search(book, typed, first) : [suggest(book, current)]
  const hits = (list: Jump[]) =>
    list
      .map((x) => ({ ...x, at: rank(x.label, typed) }))
      .filter((x) => x.at)
      .sort((a, b) => b.at - a.at)
  const jumps = !open
    ? []
    : typed
      ? [
          { title: 'Thao tác nhanh', list: hits(actions) },
          { title: 'Màn', list: hits(pages) },
        ]
      : [{ title: 'Thao tác nhanh', list: actions.map((x) => ({ ...x, at: 0 })) }]
  // Gõ đúng đầu tên một màn hay một việc thì đưa lên trên, còn lại đứng sau dữ liệu của shop.
  const onTop = jumps.filter((j) => j.list[0]?.at === 1),
    below = jumps.filter((j) => !onTop.includes(j))
  const jumpGroup = ({ title, list }: (typeof jumps)[number]) =>
    list.length > 0 && (
      <CommandGroup key={title} heading={title}>
        {list.map(({ label, Icon, run }) => (
          <CommandItem
            key={label}
            value={`${title}-${label}`}
            onSelect={() => {
              onOpenChange(false)
              run()
            }}
          >
            <Icon />
            {label}
          </CommandItem>
        ))}
      </CommandGroup>
    )
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Tìm nhanh"
      description="Tìm đơn hàng, khách, sản phẩm hoặc khoản thu chi"
      showCloseButton={false}
      // Neo mép trên để ô nhập đứng yên khi số kết quả thay đổi.
      className="top-[12dvh] translate-y-0 max-[860px]:top-2"
      shouldFilter={false}
      value={at}
      onValueChange={setAt}
    >
      <CommandInput
        value={query}
        onValueChange={(v) => {
          setQuery(v)
          setFull([])
          // Bỏ dòng đang chọn, nếu không danh sách sẽ cuộn theo nó xuống dưới.
          setAt('')
        }}
        placeholder="Tìm đơn, khách, sản phẩm, thu chi"
        className="text-base"
      />
      <CommandList ref={list} className="max-h-[min(460px,60dvh)]">
        <CommandEmpty>
          {typed
            ? 'Không tìm thấy gì. Thử mã đơn, tên hoặc số điện thoại khách, tên sản phẩm.'
            : 'Gõ mã đơn, tên hoặc số điện thoại khách, tên sản phẩm.'}
        </CommandEmpty>
        {onTop.map(jumpGroup)}
        {sections.map(({ title, unit, rows }) => {
          const shown = !typed || full.includes(title) ? rows : rows.slice(0, FEW),
            more = rows.length - shown.length
          return (
            rows.length > 0 && (
              <CommandGroup key={title} heading={title}>
                {shown.map(({ id, Icon, label, note }) => (
                  <CommandItem
                    key={id}
                    value={id}
                    onSelect={() => {
                      onOpenChange(false)
                      onPick(id)
                    }}
                  >
                    <Icon />
                    {label}
                    <CommandShortcut className="shrink-0 pl-2 text-sm tracking-normal">{note}</CommandShortcut>
                  </CommandItem>
                ))}
                {more > 0 && (
                  <CommandItem
                    value={`xem-${title}`}
                    className="text-muted-foreground"
                    onSelect={() => {
                      setFull([...full, title])
                      // Nút này biến mất thì danh sách tự chọn lại dòng đầu, nên đợi xong mới chọn dòng vừa hiện.
                      requestAnimationFrame(() => setAt(rows[FEW].id))
                    }}
                  >
                    <span className="pl-7">
                      Xem thêm {more} {unit}
                    </span>
                  </CommandItem>
                )}
              </CommandGroup>
            )
          )
        })}
        {below.map(jumpGroup)}
      </CommandList>
      <div className="findkeys" aria-hidden="true">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> Chọn
        </span>
        <span>
          <kbd>Enter</kbd> Mở
        </span>
        <span>
          <kbd>Esc</kbd> Đóng
        </span>
      </div>
    </CommandDialog>
  )
}
