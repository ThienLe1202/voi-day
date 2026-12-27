import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { cn, matches } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  ArrowsLeftRightIcon,
  BankIcon,
  MagnifyingGlassIcon,
  MinusIcon,
  MoneyIcon,
  PlusIcon,
} from '@phosphor-icons/react'
import { ICONS, MoneyField, Thumb } from './Products'
import { CategoryBar } from './CategoryBar'
import { ActiveFilters, FilterButton } from './FilterPanel'
import { Panel, useWide } from './Panel'
import { partsOf } from './channels'
import { type Book, dong, shortDate } from './data'
import { type Filters, NO_FILTERS, categoriesOf, passes } from './filters'
import { coverOf, inkOf, photoOf } from './photos'
import {
  type Level,
  type Levels,
  type Line,
  type Order,
  type Pay,
  type Product,
  WALK_IN,
  countOf,
  createOrder,
  findVariant,
  levels,
  payName,
  productHealth,
  sumLevels,
  totalOf,
  variantHealth,
} from './shop'
import { barcodeOf, findBarcode, isBarcode, useScanner } from './scanner'
import { PageHead } from './views'
import { ScreenHead, useApp } from '@/components/mobile'

/** Đơn đang nhập ở quầy. Giữ nguyên khi nhân viên sang màn khác để tra hàng. */
export type Cart = { lines: Line[]; customer: string; customerId?: string; pay: Exclude<Pay, 'later'>; given: number }
export const EMPTY_CART: Cart = { lines: [], customer: '', pay: 'cash', given: 0 }
export const isStarted = (c: Cart) => c.lines.length > 0 || !!c.customer.trim()

/** Hàng đang ở đâu, để lấy cho khách. */
const place = (l: Pick<Level, 'free' | 'shop'>) =>
  l.free <= 0 ? 'Hết hàng' : l.shop ? `Cửa hàng còn ${l.shop}` : 'Chỉ còn trong kho'

export const Photo = ({ p, color, className }: { p: Product; color?: string; className?: string }) => {
  const src = (color && photoOf(p, color)) || coverOf(p),
    Icon = ICONS[p.group]
  return src ? (
    <img className={cn('photo bg-muted object-cover', className)} src={src} alt="" loading="lazy" />
  ) : (
    <span className={cn('photo bg-muted text-muted-foreground', className)} aria-hidden="true">
      <Icon size={32} />
    </span>
  )
}

export function Stepper({
  label,
  value,
  min = 0,
  max,
  loose,
  onChange,
}: {
  label: string
  value: number
  /** ở mức này thì nút bớt tắt */ min?: number
  max: number
  /** cho nhập quá `max`, chỉ báo đỏ */ loose?: boolean
  onChange: (n: number) => void
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="secondary"
        size="icon-sm"
        type="button"
        aria-label={`Bớt ${label}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <MinusIcon size={14} />
      </Button>
      <Input
        className="qty h-8 w-11 px-1 text-center"
        inputMode="numeric"
        aria-label={`Số lượng ${label}`}
        aria-invalid={value > max}
        value={value}
        onChange={(e) => onChange(Math.max(1, Number(e.target.value.replace(/\D/g, '').slice(0, 4))))}
      />
      <Button
        variant="secondary"
        size="icon-sm"
        type="button"
        aria-label={`Thêm ${label}`}
        disabled={!loose && value >= max}
        onClick={() => onChange(value + 1)}
      >
        <PlusIcon size={14} />
      </Button>
    </div>
  )
}

/** Các món đang chọn, dùng chung cho giỏ hàng và món đổi sang. Dòng một là tên và số lượng,
    dòng hai là màu, size và đơn giá × số lượng = thành tiền. Giảm về 0 là bỏ món đó. */
export function CartLines({
  book,
  all,
  lines,
  setLines,
}: {
  book: Book
  all: Levels
  lines: Line[]
  setLines: (l: Line[]) => void
}) {
  /** món đang hiện đủ tên, vì tên dài bị cắt còn một dòng */
  const [whole, setWhole] = useState('')
  return (
    <ul className="lines cartlines">
      {lines.map((l) => {
        const { product: p, variant: v } = findVariant(book, l.variant),
          { free, shop } = all[v.id]
        return (
          <li key={v.id}>
            <Thumb p={p} color={v.name} />
            <div className="what">
              <button
                type="button"
                className="name"
                title={p.name}
                aria-expanded={whole === v.id}
                onClick={() => setWhole(whole === v.id ? '' : v.id)}
              >
                {p.name}
              </button>
              <small>{v.name}</small>
            </div>
            <Stepper
              label={`${p.name}, ${v.name}`}
              value={l.qty}
              max={free}
              onChange={(qty) =>
                setLines(
                  qty < 1
                    ? lines.filter((x) => x.variant !== v.id)
                    : lines.map((x) => (x.variant === v.id ? { ...x, qty } : x)),
                )
              }
            />
            <div className="sum">
              {l.qty > free ? (
                <em>Chỉ còn {Math.max(0, free)}</em>
              ) : (
                l.qty > shop && <span>Lấy {l.qty - shop} ở kho</span>
              )}
              <span className="money">
                {l.qty > 1 && `${dong(l.price)} × ${l.qty} = `}
                <b>{dong(l.qty * l.price)}</b>
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
export const isOver = (lines: Line[], all: Levels) => lines.some((l) => l.qty > all[l.variant].free)
export const addLine = (lines: Line[], p: Product, variant: string, qty = 1): Line[] =>
  lines.some((l) => l.variant === variant)
    ? lines.map((l) => (l.variant === variant ? { ...l, qty: l.qty + qty } : l))
    : [...lines, { variant, qty, price: p.price }]

/** Còn bao nhiêu và lấy ở đâu, đã trừ `taken` là số đang nằm trong giỏ. */
const stockText = (p: Product, l: Level, taken: number) => {
  const left = l.free - taken,
    near = Math.min(left, Math.max(0, l.shop - taken)),
    unit = p.group === 'Giày' ? 'đôi' : 'cái'
  if (left <= 0) return taken ? 'đã chọn hết số còn lại' : 'hết hàng'
  return `cửa hàng còn ${near} ${unit}, trong kho còn ${left - near}${near ? '' : ', cần vào kho lấy'}`
}

/** Chọn màu và size. `query` là chữ đang tìm, để chọn sẵn đúng màu và size khách hỏi. `any` cho đổi sang sản phẩm khác. */
export function VariantDialog({
  book,
  all,
  product,
  query = '',
  lines,
  any,
  label = 'Thêm vào giỏ',
  onClose,
  onPick,
}: {
  book: Book
  all: Levels
  product: Product
  query?: string
  lines: Line[]
  any?: boolean
  label?: string
  onClose: () => void
  onPick: (p: Product, variant: string, qty: number) => void
}) {
  const [id, setId] = useState(product.id)
  const p = book.products.find((x) => x.id === id)!
  const left = (v: string) => all[v].free - (lines.find((l) => l.variant === v)?.qty ?? 0)
  const best = (x: Product, q = '') =>
    (q &&
      x.variants.find(
        (v) => left(v.id) > 0 && matches(`${x.sku} ${x.brand} ${x.name} ${v.name} ${barcodeOf(v.id)}`, q),
      )) ||
    x.variants.find((v) => all[v.id].shop > 0 && left(v.id) > 0) ||
    x.variants.find((v) => left(v.id) > 0) ||
    x.variants[0]
  const [picked, setPicked] = useState(() => best(product, query).id)
  const v = p.variants.find((x) => x.id === picked) ?? p.variants[0],
    { color, size } = partsOf(v.name)
  const colors = [...new Set(p.variants.map((x) => partsOf(x.name).color))],
    sizes = p.variants.filter((x) => partsOf(x.name).color === color)
  const ofColor = (c: string) => p.variants.filter((x) => partsOf(x.name).color === c)
  /** Đổi màu vẫn giữ size khách cần, kể cả khi màu mới đã hết size đó, để không bán nhầm sang size khác. */
  const pickColor = (c: string) => {
    const same = ofColor(c)
    setPicked((same.find((x) => partsOf(x.name).size === size) ?? same.find((x) => left(x.id) > 0) ?? same[0]).id)
  }
  const none = left(v.id) <= 0
  const [typed, setQty] = useState(1),
    /** đổi sang phân loại còn ít hơn thì số lượng tự hạ theo */ qty = Math.min(typed, Math.max(1, left(v.id)))
  const isLow = (x: string) => variantHealth(p, { ...all[x], free: left(x) }) === 'low'
  // Màn hình thấp thì phần chọn phải cuộn: cuộn sẵn tới size đang chọn.
  const options = useRef<HTMLDivElement>(null)
  useEffect(() => {
    options.current?.querySelector('.sizes [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [id])
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex flex-col overflow-hidden sm:max-w-[480px]" aria-describedby={undefined}>
        <DialogTitle>{any ? 'Chọn món đổi sang' : p.name}</DialogTitle>
        <form
          className="flex min-h-0 flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!none) onPick(p, v.id, qty)
          }}
        >
          {any && (
            <div className="field">
              <label className="text-sm font-medium" htmlFor="b-product">
                Sản phẩm
              </label>
              <Select
                value={id}
                onValueChange={(x) => {
                  setId(x)
                  setPicked(best(book.products.find((y) => y.id === x)!).id)
                }}
              >
                <SelectTrigger className="w-full" id="b-product">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {book.products.map((x) => (
                    <SelectItem key={x.id} value={x.id}>
                      {x.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="flex items-center gap-4">
            <Photo p={p} color={color} className="w-16 shrink-0" />
            <div>
              <div className="money text-figure">{dong(p.price)}</div>
              <div className="text-meta text-muted-foreground">{p.sku}</div>
              <div className="text-meta text-muted-foreground tabular-nums">Mã vạch {barcodeOf(v.id)}</div>
            </div>
          </div>
          {(colors.length > 1 || size) && (
            <div className="options" ref={options}>
              {colors.length > 1 && (
                <div className="field" role="group" aria-label="Màu">
                  <span className="text-sm font-medium">Màu</span>
                  <div className="colors">
                    {colors.map((c) => {
                      const src = photoOf(p, c),
                        gone = ofColor(c).every((x) => left(x.id) <= 0)
                      return (
                        <button
                          type="button"
                          key={c}
                          aria-pressed={c === color}
                          aria-label={gone ? `${c}, hết hàng` : undefined}
                          data-gone={gone || undefined}
                          onClick={() => pickColor(c)}
                        >
                          {src ? (
                            <img src={src} alt="" />
                          ) : (
                            <i style={{ background: inkOf(c)[0] }} aria-hidden="true" />
                          )}
                          <span>{c}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {size && (
                <div className="field" role="group" aria-label="Size">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Size</span>
                    <span className="flex items-center gap-3 text-meta text-muted-foreground">
                      {sizes.some((x) => isLow(x.id)) && (
                        <span className="flex items-center gap-1.5">
                          <i className="lowdot" aria-hidden="true" />
                          Sắp hết
                        </span>
                      )}
                      {sizes.some((x) => left(x.id) <= 0) && (
                        <span className="flex items-center gap-1.5">
                          <i className="outmark" aria-hidden="true" />
                          Hết hàng
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="sizes">
                    {sizes.map((x) => {
                      const s = partsOf(x.name).size,
                        low = isLow(x.id)
                      return (
                        <button
                          type="button"
                          key={x.id}
                          aria-pressed={x.id === v.id}
                          aria-label={left(x.id) <= 0 ? `${s}, hết hàng` : low ? `${s}, sắp hết` : undefined}
                          disabled={left(x.id) <= 0}
                          onClick={() => setPicked(x.id)}
                        >
                          {s}
                          {low && <i className="lowdot" aria-hidden="true" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">Số lượng</span>
            <Stepper
              label={p.name}
              value={qty}
              min={1}
              max={Math.max(1, left(v.id))}
              onChange={(n) => setQty(Math.max(1, Math.min(n, Math.max(1, left(v.id)))))}
            />
          </div>
          <p className="text-sm" role="status">
            <span className="font-medium">{size ? `${color}, size ${size}` : color}:</span>{' '}
            <span className={none ? 'text-danger' : 'text-muted-foreground'}>
              {stockText(p, all[v.id], lines.find((l) => l.variant === v.id)?.qty ?? 0)}
            </span>
          </p>
          <div data-actions="" className="flex justify-end gap-3">
            <Button variant="secondary" size="lg" type="button" onClick={onClose}>
              Huỷ
            </Button>
            <Button size="lg" type="submit" disabled={none}>
              {label}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Hai mức tiền chẵn khách hay đưa: tròn trăm nghìn và tròn năm trăm nghìn. */
const roundUps = (total: number) =>
  [...new Set([1e5, 5e5].map((n) => Math.ceil(total / n) * n))].filter((n) => n > total)

function Checkout({
  book,
  all,
  cart,
  setCart,
  onPay,
  onDrop,
  title,
}: {
  book: Book
  all: Levels
  cart: Cart
  setCart: (c: Cart) => void
  onPay: () => void
  onDrop: () => void
  title?: boolean
}) {
  const [tried, setTried] = useState(false)
  const app = useApp(),
    form = useRef<HTMLFormElement>(null)
  const { lines, pay, given } = cart,
    total = totalOf(lines),
    cash = pay === 'cash',
    over = isOver(lines, all),
    short = cash && given < total
  const typed = cart.customer.trim(),
    people =
      typed.length > 2 && !cart.customerId
        ? book.customers
            .filter((c) => c.kind === 'retail' && matches(`${c.name} ${c.phone} ${c.phone.replace(/ /g, '')}`, typed))
            .slice(0, 4)
        : []
  // Giỏ dài thì cuộn tới món vừa thêm, vì phần tổng tiền ghim ở đáy có thể đang che nó.
  const before = useRef(lines.length)
  useEffect(() => {
    if (lines.length > before.current)
      form.current?.parentElement?.querySelector('.cartlines > li:last-child')?.scrollIntoView({ block: 'nearest' })
    before.current = lines.length
  }, [lines.length])
  const head = title && (
    <div className="flex min-h-8 items-center justify-between">
      <h2 className="text-subhead">Giỏ hàng</h2>
      {isStarted(cart) && (
        <Button variant="ghost" size="sm" className="-mr-3 text-muted-foreground" onClick={onDrop}>
          Bỏ đơn
        </Button>
      )}
    </div>
  )
  if (!lines.length)
    return (
      <>
        {head}
        <p className="mt-2 text-sm text-muted-foreground">
          Chưa có món nào. Quét mã vạch, hoặc bấm vào một sản phẩm để chọn màu và size.
        </p>
      </>
    )
  const missing = short && given > 0,
    /** chưa biết khách đưa bao nhiêu thì chưa có tiền thối, không ghi 0 ₫ */ blank = short && !given
  const foot = (
    <>
      <dl className="paying">
        <dt>
          Tổng tiền <small>{countOf(lines)} món</small>
        </dt>
        <dd className="money">{dong(total)}</dd>
        {cash && (
          <>
            <dt className="change">{missing ? 'Còn thiếu' : 'Tiền thối'}</dt>
            <dd className="change money" data-missing={missing || undefined}>
              {blank ? '−' : dong(Math.abs(given - total))}
            </dd>
          </>
        )}
      </dl>
      {over && <p className="text-meta text-danger">Có món nhiều hơn số còn bán được. Giảm số lượng rồi thu tiền.</p>}
      <Button size="lg" type="submit" disabled={over || short} aria-describedby={short ? 'g-why' : undefined}>
        Thu tiền
      </Button>
      {short && (
        <p id="g-why" className="text-center text-meta text-muted-foreground">
          {given ? 'Khách đưa chưa đủ tiền.' : 'Nhập tiền khách đưa hoặc bấm Vừa đủ.'}
        </p>
      )}
    </>
  )
  return (
    <>
      {head}
      <CartLines book={book} all={all} lines={lines} setLines={(l) => setCart({ ...cart, lines: l })} />
      <form
        ref={form}
        noValidate
        className="mt-4 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          setTried(true)
          // Ô tiền có thể đang bị cuộn khuất, nên đưa con trỏ về đó để thấy lỗi.
          if (short) document.getElementById('g-given')?.focus()
          if (over || short) return
          // Đơn sau bắt đầu sạch, không mang theo lỗi của đơn này.
          setTried(false)
          onPay()
        }}
      >
        <div className="field">
          <label className="text-sm font-medium" htmlFor="g-name">
            Khách
          </label>
          <Input
            id="g-name"
            className="h-10"
            maxLength={60}
            autoComplete="off"
            placeholder="Khách lẻ, hoặc nhập số điện thoại"
            value={cart.customer}
            onChange={(e) => setCart({ ...cart, customer: e.target.value, customerId: undefined })}
          />
          {people.length > 0 && (
            <div className="found" role="group" aria-label="Khách đã có">
              {people.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setCart({ ...cart, customer: c.name, customerId: c.id })}
                >
                  <span>
                    {c.name}
                    <small>{c.phone || 'Chưa có số'}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="field">
          <span className="text-sm font-medium">Khách trả bằng</span>
          <Segmented className="payby" value={pay} onValueChange={(v) => setCart({ ...cart, pay: v as Cart['pay'] })}>
            <SegmentedItem value="cash">
              <MoneyIcon size={16} />
              Tiền mặt
            </SegmentedItem>
            <SegmentedItem value="bank">
              <BankIcon size={16} />
              Chuyển khoản
            </SegmentedItem>
          </Segmented>
        </div>
        {cash && (
          <>
            <MoneyField
              id="g-given"
              label="Tiền khách đưa"
              value={given}
              onChange={(n) => setCart({ ...cart, given: n })}
              error={tried && short && (given ? `Còn thiếu ${dong(total - given)}` : 'Nhập số tiền khách đưa')}
            />
            <div className="flex gap-2">
              {[total, ...roundUps(total)].map((n, i) => (
                <Button
                  key={n}
                  type="button"
                  size="sm"
                  className="min-w-0 flex-1 px-1"
                  variant={given === n ? 'soft' : 'secondary'}
                  aria-pressed={given === n}
                  onClick={() => setCart({ ...cart, given: n })}
                >
                  {i ? dong(n) : 'Vừa đủ'}
                </Button>
              ))}
            </div>
          </>
        )}
        {!cash && (
          <p className="text-meta text-muted-foreground">Kiểm tra tiền đã vào tài khoản rồi mới bấm Thu tiền.</p>
        )}
        {/* Tổng tiền và nút đi cùng nhau, luôn ghim ở đáy khung; trên điện thoại dùng thanh nút sẵn có của trang. */}
        <div data-actions={app ? '' : undefined} className={cn('grid gap-3', !app && 'payfoot')}>
          {foot}
        </div>
      </form>
    </>
  )
}

/** Ghi đơn tại quầy. Khách mới gõ số điện thoại thì lưu số đó vào danh sách khách. */
export function sell(b: Book, c: Cart): { book: Book; order: Order } {
  const typed = c.customer.trim(),
    number = /^[\d .+]{8,}$/.test(typed) ? typed : '',
    known = number && b.customers.find((x) => x.phone.replace(/\D/g, '') === number.replace(/\D/g, ''))
  const name = known ? known.name : number ? `Khách ${number}` : typed || WALK_IN
  const made = createOrder(b, {
    channel: 'Cửa hàng',
    customer: name,
    customerId: known ? known.id : c.customerId,
    place: 'Mua tại cửa hàng',
    lines: c.lines,
    pay: c.pay,
  })
  return number && !known
    ? {
        ...made,
        book: {
          ...made.book,
          customers: made.book.customers.map((x) => (x.id === made.order.customerId ? { ...x, phone: number } : x)),
        },
      }
    : made
}

type Props = {
  book: Book
  cart: Cart
  setCart: (c: Cart) => void
  onPay: () => void
  onDrop: () => void
  /** máy quét vừa đọc một mã: đóng các hộp đang che màn bán hàng */ onScan: () => void
}

export function SellView({ book, cart, setCart, onPay, onDrop, onScan }: Props) {
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [picking, setPicking] = useState<Product | null>(null)
  const [viewing, setViewing] = useState(false)
  const app = useApp(),
    wide = useWide(),
    all = levels(book)
  const list = book.products.filter((p) => passes(p, filters, query, all)),
    countIf = (f: Filters) => book.products.filter((p) => passes(p, f, query, all)).length
  // Tìm mà chỉ khớp hàng nằm ngoài bộ lọc thì vẫn hiện ra, để bộ lọc quên tắt không che mất hàng.
  const found = query.trim() ? book.products.filter((p) => passes(p, NO_FILTERS, query, all)) : list,
    shown = list.length ? list : found
  const search = useRef<HTMLInputElement>(null)
  // Có chuột thì đưa sẵn con trỏ vào ô tìm. Máy cảm ứng thì không, vì bàn phím ảo sẽ che màn hình.
  useEffect(() => {
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) search.current?.focus({ preventScroll: true })
  }, [])
  /** Quét đúng mã của một màu và size thì vào thẳng giỏ, không phụ thuộc bộ lọc. */
  const scan = (code: string) => {
    const hit = findBarcode(book, code)
    setQuery('')
    setPicking(null)
    onScan()
    // Trên điện thoại thì báo ở phía trên, để không che thanh giỏ hàng.
    const note = { id: 'scan', position: wide ? undefined : ('top-center' as const) }
    if (!hit) return toast.error(`Không có sản phẩm nào mang mã ${code}`, note)
    const { product: p, variant: v } = hit,
      name = `${p.name}, ${v.name}`,
      taken = cart.lines.find((l) => l.variant === v.id)?.qty ?? 0
    if (all[v.id].free - taken <= 0)
      return toast.error(taken ? `Đã chọn hết số còn lại của ${name}` : `${name} đã hết hàng`, note)
    setCart({ ...cart, lines: addLine(cart.lines, p, v.id) })
    toast.success(`Đã thêm ${name}`, note)
  }
  useScanner(search, scan)
  const checkout = {
    book,
    all,
    cart,
    setCart,
    onDrop,
    onPay: () => {
      setViewing(false)
      onPay()
    },
  }
  return (
    <>
      {app && (
        <ScreenHead
          title="Bán tại quầy"
          end={
            <a className="m-text" href="#doi-tra">
              Đổi, trả hàng
            </a>
          }
        />
      )}
      <div className="sell">
        <div className="min-w-0">
          {/* Nằm trong cột trái để giỏ hàng bắt đầu ngay từ đầu trang, đủ chỗ trên laptop. */}
          {!app && <PageHead title="Bán tại quầy" />}
          <div className="filters">
            <InputGroup>
              <InputGroupInput
                ref={search}
                type="search"
                placeholder="Tìm tên, màu, size hoặc quét mã"
                aria-label="Tìm sản phẩm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || !query.trim()) return
                  e.preventDefault()
                  if (isBarcode(query.trim())) scan(query.trim())
                  else if (shown[0]) setPicking(shown[0])
                }}
              />
              <InputGroupAddon>
                <MagnifyingGlassIcon size={16} />
              </InputGroupAddon>
            </InputGroup>
            {!app && (
              <Button variant="secondary" size="lg" className="max-[560px]:w-full" asChild>
                <a href="#doi-tra">
                  <ArrowsLeftRightIcon size={16} />
                  Đổi, trả hàng
                </a>
              </Button>
            )}
          </div>
          <CategoryBar
            groups={categoriesOf(book)}
            value={filters.category}
            onChange={(category) => setFilters({ ...filters, category })}
            countOf={(category) => countIf({ ...filters, category })}
          >
            <FilterButton book={book} filters={filters} onChange={setFilters} countOf={countIf} />
          </CategoryBar>
          <ActiveFilters filters={filters} onChange={setFilters} />
          {found.length > list.length && (
            <div className="outside" role="status">
              {list.length
                ? `Còn ${found.length - list.length} mẫu khớp từ khoá nằm ngoài bộ lọc.`
                : 'Bộ lọc đang chọn không có mẫu này. Dưới đây là hàng ngoài bộ lọc.'}
              <Button variant="link" size="inline" onClick={() => setFilters(NO_FILTERS)}>
                Bỏ lọc
              </Button>
            </div>
          )}
          {shown.length ? (
            <div className="shelf">
              {shown.map((p) => {
                const t = sumLevels(p, all),
                  health = productHealth(p, all),
                  taken = cart.lines.reduce((n, l) => n + (p.variants.some((v) => v.id === l.variant) ? l.qty : 0), 0)
                return (
                  <button type="button" key={p.id} onClick={() => setPicking(p)}>
                    <Photo p={p} />
                    {/* key theo số lượng để nhãn nảy nhẹ mỗi lần số đổi */}
                    {taken > 0 && (
                      <span key={taken} className="taken">
                        {taken} trong giỏ
                      </span>
                    )}
                    <b>{p.name}</b>
                    <strong className="money">{dong(p.price)}</strong>
                    <small>{place(t)}</small>
                    {t.free > 0 && (health.state === 'out' || health.state === 'low') && (
                      <small data-state={health.state}>{health.text}</small>
                    )}
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="my-6 flex flex-col items-start gap-3">
              <p className="text-muted-foreground">Không có mẫu nào khớp từ khoá và bộ lọc đang chọn.</p>
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('')
                  setFilters(NO_FILTERS)
                }}
              >
                Xem lại tất cả
              </Button>
            </div>
          )}
        </div>
        {wide ? (
          <aside className="tile cart" aria-label="Giỏ hàng">
            <Checkout {...checkout} title />
          </aside>
        ) : (
          cart.lines.length > 0 && (
            <div className="cartbar">
              <div>
                <small>{countOf(cart.lines)} món</small>
                <b className="money">{dong(totalOf(cart.lines))}</b>
              </div>
              <Button size="lg" onClick={() => setViewing(true)}>
                Xem giỏ hàng
              </Button>
            </div>
          )
        )}
      </div>
      {!wide && viewing && (
        <Panel
          title="Giỏ hàng"
          onClose={() => setViewing(false)}
          actions={
            isStarted(cart) && (
              <Button variant="ghost" size="default" className="text-muted-foreground" onClick={onDrop}>
                Bỏ đơn
              </Button>
            )
          }
        >
          <Checkout {...checkout} />
        </Panel>
      )}
      {picking && (
        <VariantDialog
          key={picking.id}
          book={book}
          all={all}
          product={picking}
          query={query}
          lines={cart.lines}
          onClose={() => setPicking(null)}
          onPick={(p, v, n) => {
            setCart({ ...cart, lines: addLine(cart.lines, p, v, n) })
            setPicking(null)
          }}
        />
      )}
    </>
  )
}

/** Hỏi trước khi bỏ một giỏ hàng chưa thu tiền. */
export function DropDialog({ cart, onStay, onDrop }: { cart: Cart; onStay: () => void; onDrop: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onStay()}>
      <DialogContent className="sm:max-w-[420px]" aria-describedby="drop-note">
        <DialogTitle>Bỏ đơn đang nhập?</DialogTitle>
        <p id="drop-note" className="text-sm text-muted-foreground">
          {cart.lines.length
            ? `Giỏ hàng có ${countOf(cart.lines)} món, ${dong(totalOf(cart.lines))}, chưa thu tiền. Bỏ đơn thì các món này được trả lại kệ.`
            : 'Thông tin khách vừa nhập sẽ bị xoá.'}
        </p>
        <div data-actions="" className="flex justify-end gap-3">
          <Button variant="secondary" size="lg" autoFocus onClick={onStay}>
            Nhập tiếp
          </Button>
          <Button variant="destructive" size="lg" onClick={onDrop}>
            Bỏ đơn
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export type Paid = { order: Order; given: number }
export function PaidDialog({
  paid: { order: o, given },
  onPrint,
  onNext,
}: {
  paid: Paid
  onPrint: () => void
  onNext: () => void
}) {
  const total = totalOf(o.lines),
    cash = o.pay === 'cash'
  return (
    <Dialog open onOpenChange={(open) => !open && onNext()}>
      <DialogContent className="sm:max-w-[420px]" aria-describedby={undefined}>
        <DialogTitle>Đã thu tiền</DialogTitle>
        <div>
          <div className="text-meta text-muted-foreground">{cash ? 'Thối lại khách' : 'Khách đã chuyển khoản'}</div>
          <div className="money text-display">{dong(cash ? given - total : total)}</div>
        </div>
        <dl className="result mt-0">
          <dt>Đơn</dt>
          <dd>{o.code}</dd>
          <dt>Khách</dt>
          <dd>{o.customer}</dd>
          <dt>Trả bằng</dt>
          <dd>{payName(o)}</dd>
          <dt>Lúc</dt>
          <dd>
            {o.at && `${o.at}, `}
            {shortDate(o.date)}
          </dd>
          {cash && (
            <>
              <dt>Tổng tiền</dt>
              <dd className="money">{dong(total)}</dd>
              <dt>Khách đưa</dt>
              <dd className="money">{dong(given)}</dd>
            </>
          )}
        </dl>
        <div data-actions="" className="flex justify-end gap-3">
          <Button variant="secondary" size="lg" onClick={onPrint}>
            In hoá đơn
          </Button>
          <Button size="lg" autoFocus onClick={onNext}>
            Đơn tiếp theo
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
