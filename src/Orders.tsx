import { useEffect, useRef, useState } from 'react'
import { cn, matches } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import { useApp } from '@/components/mobile'
import { DatePicker } from './DatePicker'
import { LeaveBar, useLeave } from './Leave'
import { Pager, pageOf } from './Pager'
import { MoneyField, Thumb } from './Products'
import { Stepper } from './Sell'
import { ChannelIcon } from './Channels'
import { depot, priceOn } from './channels'
import { openShift } from './store'
import { type Book, dayAt, dong, offsetOf, shortDate } from './data'
import {
  CHANNELS,
  DEPOSIT,
  NEXT,
  STATUS,
  type Channel,
  type Customer,
  type Line,
  type Order,
  type Status,
  findVariant,
  shortOrders,
  lateOrders,
  levels,
  minDeposit,
  needs,
  NO_PLACE,
  noPlace,
  PAY,
  type Pay,
  teamPrice,
  totalOf,
  unitOf,
  WALK_IN,
} from './shop'
import { PERIODS, PageHead, Row } from './views'

export type OrderTab = Status | 'all' | 'short' | 'late' | 'off'
/** Đơn hoàn và huỷ nằm chung một thẻ `off`, chọn tiếp từng loại bằng ô lọc trong thẻ đó. */
export const TABS: OrderTab[] = ['all', 'new', 'pack', 'short', 'late', 'ship', 'done', 'off']
export const OFF: OrderTab[] = ['off', 'back', 'cancel', 'return']
export const inOff = (t: OrderTab) => OFF.includes(t)
export const PAGE = 40
export const tabName = (t: OrderTab) =>
  t === 'all'
    ? 'Tất cả'
    : t === 'short'
      ? 'Thiếu hàng'
      : t === 'late'
        ? 'Trễ hẹn'
        : t === 'off'
          ? 'Hoàn, huỷ'
          : STATUS[t].label

export const StatusBadge = ({ status }: { status: Status }) => (
  <Badge variant={STATUS[status].badge}>{STATUS[status].label}</Badge>
)
export const summary = (b: Book, o: Order) => {
  const [first, ...rest] = o.lines,
    { product, variant } = findVariant(b, first.variant)
  return {
    text: `${product.name}, ${variant.name}`,
    more: rest.length ? `và ${rest.length} loại khác` : first.qty > 1 ? `${first.qty} ${unitOf(product.group)}` : '',
  }
}

export type OrdersProps = {
  book: Book
  tab: OrderTab
  setTab: (t: OrderTab) => void
  channel: string
  setChannel: (c: string) => void
  openId: string | null
  onOpen: (id: string) => void
  onAdvance: (ids: string[], to: Status) => void
}

/** Bộ lọc và các đơn đang hiện, dùng chung cho bảng trên máy tính và danh sách trên điện thoại. */
export function useOrderList({
  book,
  tab,
  channel,
  paged = false,
}: Pick<OrdersProps, 'book' | 'tab' | 'channel'> & {
  /** máy tính chia trang, điện thoại xem thêm dần */ paged?: boolean
}) {
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState('all')
  const [picked, setPicked] = useState<string[]>([])
  const [shown, setShown] = useState(PAGE)
  const [page, setPage] = useState(0)
  const short = shortOrders(book),
    late = lateOrders(book, short)
  const base = book.orders.filter(
    (o) =>
      (channel === 'all' || o.channel === channel) &&
      (period === 'all' || offsetOf(o.date) > -Number(period)) &&
      matches(
        `${o.code} ${o.customer} ${o.place} ${o.lines
          .map((l) => {
            const f = findVariant(book, l.variant)
            return `${f.product.name} ${f.variant.name} ${f.product.sku}`
          })
          .join(' ')}`,
        query,
      ),
  )
  const inTab = (t: OrderTab) =>
    t === 'all'
      ? base
      : base.filter((o) =>
          t === 'short'
            ? short.has(o.id)
            : t === 'late'
              ? late.has(o.id)
              : t === 'off'
                ? inOff(o.status)
                : o.status === t,
        )
  const list = inTab(tab),
    rows = paged ? pageOf(list, page) : list.slice(0, shown)
  const next = tab === 'all' || tab === 'short' || tab === 'late' || tab === 'off' ? undefined : NEXT[tab]
  const usable = (o: Order) => tab !== 'pack' || (!short.has(o.id) && !noPlace(o))
  const chosen = picked.filter((id) => rows.some((o) => o.id === id && usable(o))),
    free = rows.filter(usable)
  const reset = () => {
    setPicked([])
    setShown(PAGE)
    setPage(0)
  }
  const waiting = book.orders.filter((o) => o.status === 'new' || o.status === 'pack').length
  const filtered = query.trim() || channel !== 'all' || period !== 'all'
  return {
    query,
    setQuery,
    period,
    setPeriod,
    picked,
    setPicked,
    shown,
    setShown,
    page,
    setPage,
    short,
    late,
    inTab,
    list,
    rows,
    next,
    usable,
    chosen,
    free,
    reset,
    waiting,
    filtered,
  }
}

export function OrdersView(props: OrdersProps) {
  const { book, tab, setTab, channel, setChannel, openId, onOpen, onAdvance } = props
  const {
    query,
    setQuery,
    period,
    setPeriod,
    setPicked,
    page,
    setPage,
    short,
    late,
    inTab,
    list,
    rows,
    next,
    usable,
    chosen,
    free,
    reset,
    waiting,
    filtered,
  } = useOrderList({ ...props, paged: true })
  const tabs = useRef<HTMLDivElement>(null)
  // Trên điện thoại hàng thẻ dài hơn màn hình, nên kéo thẻ đang chọn vào tầm nhìn.
  useEffect(() => {
    const row = tabs.current,
      on = row?.querySelector<HTMLElement>('[data-state=active]')
    if (row && on)
      row.scrollLeft +=
        on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2
  }, [tab])
  return (
    <>
      <PageHead
        title={
          waiting
            ? [
                [1, String(waiting)],
                [3, 'đơn'],
                [4, 'cần'],
                [2, 'xử lý'],
              ]
            : 'Không còn đơn chờ xử lý'
        }
        note={
          short.size
            ? `${short.size} đơn đang thiếu hàng trong kho, cần nhập thêm trước khi gửi.`
            : 'Mọi đơn đang chờ đều đủ hàng để gửi.'
        }
      />
      <Tabs
        className="gap-0"
        value={inOff(tab) ? 'off' : tab}
        onValueChange={(v) => {
          setTab(v as OrderTab)
          reset()
        }}
      >
        <TabsList ref={tabs} variant="line" className="scrolltabs mb-4">
          {TABS.map((t) => (
            <TabsTrigger key={t} value={t}>
              {tabName(t)}
              <span className="count">{inTab(t).length}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={inOff(tab) ? 'off' : tab} className="min-w-0">
          <div className="filters">
            <InputGroup className="listfind">
              <InputGroupInput
                type="search"
                placeholder="Tìm mã đơn, khách, sản phẩm"
                aria-label="Tìm đơn hàng"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  reset()
                }}
              />
              <InputGroupAddon>
                <MagnifyingGlassIcon size={16} />
              </InputGroupAddon>
            </InputGroup>
            <Select
              value={period}
              onValueChange={(v) => {
                setPeriod(v)
                reset()
              }}
            >
              <SelectTrigger variant={period === 'all' ? 'default' : 'soft'} aria-label="Khoảng ngày">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {['all', '7', '14', '30'].map((k) => (
                  <SelectItem key={k} value={k}>
                    {PERIODS[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={channel}
              onValueChange={(v) => {
                setChannel(v)
                reset()
              }}
            >
              <SelectTrigger variant={channel === 'all' ? 'default' : 'soft'} aria-label="Kênh bán">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Mọi kênh</SelectItem>
                <SelectSeparator />
                {CHANNELS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {inOff(tab) && (
              <Select
                value={tab}
                onValueChange={(v) => {
                  setTab(v as OrderTab)
                  reset()
                }}
              >
                <SelectTrigger variant={tab === 'off' ? 'default' : 'soft'} aria-label="Loại hoàn, huỷ">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OFF.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t === 'off' ? 'Mọi loại' : tabName(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {(filtered || (inOff(tab) && tab !== 'off')) && (
              <Button
                variant="ghost"
                size="lg"
                className="mx-1 text-muted-foreground"
                onClick={() => {
                  setQuery('')
                  setChannel('all')
                  setPeriod('all')
                  if (inOff(tab)) setTab('off')
                  reset()
                }}
              >
                <XIcon size={16} />
                Xoá lọc
              </Button>
            )}
          </div>
          {next && free.length > 0 && (
            <div className="bulk flex items-center gap-3 flex-wrap">
              <label className="text-sm">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={chosen.length === free.length ? true : chosen.length ? 'indeterminate' : false}
                    onCheckedChange={(on) => setPicked(on ? free.map((o) => o.id) : [])}
                  />
                  {chosen.length ? `Đã chọn ${chosen.length} đơn` : 'Chọn tất cả'}
                </div>
              </label>
              <Button
                size="sm"
                disabled={!chosen.length}
                onClick={() => {
                  onAdvance(chosen, next.to)
                  setPicked([])
                }}
              >
                {next.label}
              </Button>
            </div>
          )}
          {rows.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {next && (
                    <TableHead className="w-9">
                      <span className="sr-only">Chọn</span>
                    </TableHead>
                  )}
                  <TableHead>Đơn</TableHead>
                  <TableHead className="wide">Sản phẩm</TableHead>
                  <TableHead className="wide">Kênh</TableHead>
                  <TableHead className="wide">Ngày đặt</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Tổng tiền</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((o) => {
                  const s = summary(book, o)
                  return (
                    <Row key={o.id} t={o} openId={openId} onOpen={onOpen}>
                      {next && (
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            aria-label={`Chọn đơn ${o.code}`}
                            disabled={!usable(o)}
                            checked={chosen.includes(o.id)}
                            onCheckedChange={(on) =>
                              setPicked(on ? [...chosen, o.id] : chosen.filter((id) => id !== o.id))
                            }
                          />
                        </TableCell>
                      )}
                      <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                        <Button variant="inline" size="inline" className="rowbtn">
                          {o.code}
                        </Button>
                        <div
                          className={cn(
                            'text-meta text-muted-foreground',
                            o.pay === 'later' ? '' : 'whitespace-nowrap',
                          )}
                        >
                          {o.customer}
                        </div>
                      </TableHead>
                      <TableCell className="wide">
                        {s.text}
                        {s.more && <div className="text-meta text-muted-foreground">{s.more}</div>}
                      </TableCell>
                      <TableCell className="wide">
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <ChannelIcon c={o.channel} />
                          {o.channel}
                        </span>
                      </TableCell>
                      <TableCell className="wide">
                        <span className="text-muted-foreground whitespace-nowrap">
                          {offsetOf(o.date) ? shortDate(o.date) : 'Hôm nay'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1 flex-wrap">
                          <StatusBadge status={o.status} />
                          {late.has(o.id) && <Badge variant="danger">Trễ {late.get(o.id)} ngày</Badge>}
                          {short.has(o.id) && <Badge variant="danger">Thiếu hàng</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="money font-semibold">{dong(totalOf(o.lines))}</span>
                      </TableCell>
                    </Row>
                  )
                })}
              </TableBody>
            </Table>
          ) : (
            <p className="my-6 text-muted-foreground">
              {filtered
                ? 'Không tìm thấy đơn. Thử từ khoá hoặc bộ lọc khác.'
                : tab === 'short'
                  ? 'Không có đơn nào thiếu hàng.'
                  : 'Chưa có đơn nào ở bước này.'}
            </p>
          )}
          <Pager page={page} total={list.length} unit="đơn" onPage={setPage} />
        </TabsContent>
      </Tabs>
    </>
  )
}

type Draft = Pick<
  Order,
  'channel' | 'customer' | 'place' | 'lines' | 'due' | 'customerId' | 'pay' | 'deposit' | 'note'
> & { phone?: string }

export function OrderDialog({
  book,
  counter = false,
  customer: who,
  onClose,
  onShift,
  onSave,
}: {
  book: Book
  /** mở từ nút Bán tại quầy, còn lại là Tạo đơn */ counter?: boolean
  customer?: Customer
  onClose: () => void
  /** mở ca mà vẫn giữ đơn đang nhập */ onShift: () => void
  onSave: (v: Draft) => void
}) {
  const [channel, setChannel] = useState<Channel>(counter || who?.kind === 'bulk' ? 'Cửa hàng' : 'Web riêng')
  const [pay, setPay] = useState<Pay>(who?.kind === 'bulk' ? 'later' : 'cash')
  const [customer, setCustomer] = useState(who?.name ?? '')
  const [customerId, setCustomerId] = useState(who?.id)
  const [place, setPlace] = useState(who?.place ?? '')
  const [phone, setPhone] = useState(who?.phone ?? '')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState<Line[]>([])
  const [due, setDue] = useState(dayAt(14))
  /** Để trống thì cọc đúng mức tối thiểu và tự đổi theo tổng đơn. */
  const [typedDeposit, setTypedDeposit] = useState<number | null>(null)
  const [depositBy, setDepositBy] = useState<'cash' | 'bank'>('bank')
  const [query, setQuery] = useState('')
  const [tried, setTried] = useState(false)
  const all = levels(book),
    shop = channel === 'Cửa hàng',
    bulk = shop && pay === 'later',
    shift = openShift(book),
    closed = shop && !shift
  const typed = customer.trim(),
    people =
      typed && !customerId
        ? book.customers
            .filter(
              (c) =>
                (!bulk || c.kind === 'bulk') && matches(`${c.name} ${c.phone} ${c.phone.replace(/ /g, '')}`, typed),
            )
            .slice(0, 4)
        : []
  const found = query.trim()
    ? book.products
        .flatMap((p) => p.variants.map((v) => ({ p, v })))
        .filter(({ p, v }) => matches(`${p.sku} ${p.name} ${v.name}`, query) && !lines.some((l) => l.variant === v.id))
        .slice(0, 6)
    : []
  const priceFor = (id: string, c: Channel, p = pay) => {
    const price = priceOn(book, c, id)
    return c === 'Cửa hàng' && p === 'later' ? teamPrice(price) : price
  }
  const setQty = (id: string, qty: number) =>
    setLines(qty < 1 ? lines.filter((l) => l.variant !== id) : lines.map((l) => (l.variant === id ? { ...l, qty } : l)))
  const over = needs(lines).some(([id, q]) => q > all[id].free)
  /** Tại quầy cần biết hàng đang ở đâu để lấy cho khách. */
  const where = (id: string) => {
    const l = all[id]
    return l.free <= 0
      ? 'Hết hàng'
      : !shop
        ? `Còn ${l.free}`
        : l.shop
          ? `Cửa hàng ${l.shop}, kho ${depot(l)}`
          : `Chỉ có ở kho, ${depot(l)}`
  }
  const total = totalOf(lines),
    least = minDeposit(total),
    deposit = typedDeposit ?? least,
    badDeposit =
      bulk && deposit < least
        ? `Cọc tối thiểu ${DEPOSIT}% là ${dong(least)}`
        : bulk && deposit > total
          ? `Cọc không quá tổng đơn ${dong(total)}`
          : false
  const noName = (!shop || bulk) && !customer.trim()
  const started =
    lines.length > 0 ||
    !!query.trim() ||
    customer !== (who?.name ?? '') ||
    place !== (who?.place ?? '') ||
    phone !== (who?.phone ?? '') ||
    !!note
  const guard = useLeave(started, onClose),
    app = useApp()
  return (
    <Dialog open onOpenChange={(o) => !o && guard.leave()}>
      <DialogContent app="page" className="sm:max-w-[560px]" aria-describedby={undefined}>
        <DialogTitle>{counter ? 'Bán tại quầy' : 'Tạo đơn'}</DialogTitle>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (lines.length && !over && !noName && !closed && !badDeposit)
              onSave({
                channel,
                pay: shop ? pay : undefined,
                customerId,
                customer: customer.trim() || WALK_IN,
                place: shop ? 'Mua tại cửa hàng' : place.trim() || NO_PLACE,
                phone: shop ? undefined : phone.trim(),
                note: (!shop && note.trim()) || undefined,
                lines,
                due: bulk && deposit < total ? due : undefined,
                deposit: bulk ? { amount: deposit, by: depositBy } : undefined,
              })
          }}
        >
          <div className="flex flex-col gap-4">
            <div className="two">
              <div className="field">
                <label className="text-sm font-medium" htmlFor="o-channel">
                  Kênh bán
                </label>
                <Select
                  value={channel}
                  onValueChange={(v) => {
                    const c = v as Channel
                    setChannel(c)
                    setLines(lines.map((l) => ({ ...l, price: priceFor(l.variant, c) })))
                  }}
                >
                  <SelectTrigger className="w-full" id="o-channel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CHANNELS.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="field">
                <label className="text-sm font-medium" htmlFor="o-name">
                  {bulk ? 'Đội nhóm' : 'Khách'}
                </label>
                <Input
                  id="o-name"
                  maxLength={60}
                  autoComplete="off"
                  placeholder={shop && !bulk ? 'Khách lẻ' : ''}
                  value={customer}
                  onChange={(e) => {
                    setCustomer(e.target.value)
                    setCustomerId(undefined)
                  }}
                />
                {tried && noName && <span className="text-meta text-danger">Nhập tên khách</span>}
              </div>
              {!shop && (
                <>
                  <div className="field">
                    <label className="text-sm font-medium" htmlFor="o-phone">
                      Số điện thoại
                    </label>
                    <Input
                      id="o-phone"
                      type="tel"
                      inputMode="tel"
                      maxLength={20}
                      autoComplete="off"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d+ .]/g, ''))}
                    />
                  </div>
                  <div className="field" style={{ gridColumn: '1 / -1' }}>
                    <label className="text-sm font-medium" htmlFor="o-place">
                      Địa chỉ nhận hàng
                    </label>
                    <Input
                      id="o-place"
                      placeholder="Số nhà, đường, quận, tỉnh thành"
                      maxLength={80}
                      autoComplete="off"
                      value={place}
                      onChange={(e) => setPlace(e.target.value)}
                    />
                  </div>
                  <div className="field" style={{ gridColumn: '1 / -1' }}>
                    <label className="text-sm font-medium" htmlFor="o-note">
                      Ghi chú giao hàng
                    </label>
                    <Input
                      id="o-note"
                      placeholder="Ví dụ: gọi trước khi giao"
                      maxLength={120}
                      autoComplete="off"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </div>
                </>
              )}
              {shop && (
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <span className="text-sm font-medium">Khách trả bằng</span>
                  <Segmented
                    value={pay}
                    onValueChange={(v) => {
                      const p = v as Pay
                      setPay(p)
                      setLines(lines.map((l) => ({ ...l, price: priceFor(l.variant, channel, p) })))
                    }}
                  >
                    {(Object.keys(PAY) as Pay[]).map((k) => (
                      <SegmentedItem key={k} value={k}>
                        {k === 'later' ? 'Đặt cọc' : PAY[k]}
                      </SegmentedItem>
                    ))}
                  </Segmented>
                </div>
              )}
            </div>
            {people.length > 0 && (
              <div className="found" role="group" aria-label="Khách đã có">
                {people.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => {
                      setCustomer(c.name)
                      setCustomerId(c.id)
                      setPlace(c.place)
                      setPhone(c.phone)
                    }}
                  >
                    <span>
                      {c.name}
                      <small>{c.phone || 'Chưa có số'}</small>
                    </span>
                    <small>{c.place}</small>
                  </button>
                ))}
              </div>
            )}
            <div className="field">
              <label className="text-sm font-medium" htmlFor="o-find">
                Sản phẩm
              </label>
              <InputGroup>
                <InputGroupInput
                  id="o-find"
                  autoComplete="off"
                  placeholder="Tìm tên, màu, size hoặc mã"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && query) {
                      e.preventDefault()
                      const f = found.find(({ v }) => all[v.id].free > 0)
                      if (f) {
                        setLines([...lines, { variant: f.v.id, qty: 1, price: priceFor(f.v.id, channel) }])
                        setQuery('')
                      }
                    }
                  }}
                />
                <InputGroupAddon>
                  <MagnifyingGlassIcon size={16} />
                </InputGroupAddon>
              </InputGroup>
              {query.trim() && (
                <div className="found">
                  {found.map(({ p, v }) => (
                    <button
                      type="button"
                      key={v.id}
                      disabled={all[v.id].free <= 0}
                      onClick={() => {
                        setLines([...lines, { variant: v.id, qty: 1, price: priceFor(v.id, channel) }])
                        setQuery('')
                      }}
                    >
                      <Thumb p={p} color={v.name} />
                      <span>
                        {p.name}
                        <small>{v.name}</small>
                      </span>
                      <small>{where(v.id)}</small>
                    </button>
                  ))}
                  {!found.length && <p className="m-2 text-meta text-muted-foreground">Không tìm thấy sản phẩm.</p>}
                </div>
              )}
              {tried && !lines.length && <span className="text-meta text-danger">Thêm ít nhất một sản phẩm</span>}
            </div>
            {lines.length > 0 && (
              <ul className="lines edit">
                {lines.map((l) => {
                  const { product, variant } = findVariant(book, l.variant),
                    free = all[l.variant].free
                  return (
                    <li key={l.variant}>
                      <Thumb p={product} color={variant.name} />
                      <span>
                        {product.name}
                        <small>
                          {variant.name}, {l.qty > free ? <em>chỉ còn {free}</em> : where(l.variant).toLowerCase()}
                        </small>
                      </span>
                      <Stepper
                        label={`${product.name}, ${variant.name}`}
                        value={l.qty}
                        max={free}
                        loose
                        onChange={(qty) => setQty(l.variant, qty)}
                      />
                      <b className="money">{dong(l.qty * l.price)}</b>
                    </li>
                  )
                })}
              </ul>
            )}
            {bulk && lines.length > 0 && (
              <div className="two">
                <div className="field">
                  <MoneyField
                    id="o-deposit"
                    label="Tiền đặt cọc"
                    value={deposit}
                    onChange={setTypedDeposit}
                    error={tried && badDeposit}
                  />
                  {!(tried && badDeposit) && (
                    <span className="text-meta text-muted-foreground">
                      Tối thiểu {DEPOSIT}% là {dong(least)}
                    </span>
                  )}
                </div>
                {deposit < total && (
                  <div className="field">
                    <label className="text-sm font-medium" htmlFor="o-due">
                      Hẹn trả phần còn lại
                    </label>
                    <DatePicker id="o-due" value={due} onChange={setDue} />
                  </div>
                )}
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <span className="text-sm font-medium">Nhận cọc bằng</span>
                  <Segmented value={depositBy} onValueChange={(v) => setDepositBy(v as 'cash' | 'bank')}>
                    <SegmentedItem value="cash">Tiền mặt</SegmentedItem>
                    <SegmentedItem value="bank">Chuyển khoản</SegmentedItem>
                  </Segmented>
                </div>
              </div>
            )}
            <div className="grand">
              <span className="text-sm font-medium">Tổng tiền</span>
              <span className="money text-figure">{dong(total)}</span>
              <span className="text-meta text-muted-foreground">
                {bulk
                  ? `Đội nhóm giảm 10%.${total > deposit ? ` Còn phải thu ${dong(total - deposit)}.` : ''}`
                  : shop
                    ? `Thu tiền và trừ kho ngay${shift ? `, ghi vào ${shift.name.toLowerCase()}` : ''}.`
                    : 'Giữ hàng ngay, trừ kho khi giao cho vận chuyển.'}
              </span>
            </div>
            {closed && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                <span className="text-sm">Chưa mở ca. Mở ca rồi mới bán tại quầy được.</span>
                <Button variant="soft" size="lg" type="button" onClick={onShift}>
                  Mở ca
                </Button>
              </div>
            )}
            {guard.asking ? (
              <LeaveBar guard={guard} ask="Bỏ đơn đang nhập?" drop="Bỏ đơn" />
            ) : (
              <div data-actions="" className="flex justify-end gap-3">
                {/* Trên điện thoại nút đóng nằm ở thanh đầu trang. */}
                {!app && (
                  <Button variant="secondary" size="lg" type="button" onClick={guard.leave}>
                    Huỷ
                  </Button>
                )}
                <Button size="lg" type="submit" disabled={closed}>
                  {bulk ? 'Nhận cọc và tạo đơn' : shop ? 'Thu tiền' : 'Tạo đơn'}
                </Button>
              </div>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Dòng chữ báo đã làm gì, dùng cho thông báo. */
export const doneText = (to: Status, codes: string[]) => {
  const which = codes.length === 1 ? `đơn ${codes[0]}` : `${codes.length} đơn`
  return to === 'cancel'
    ? `Đã huỷ ${which}`
    : to === 'return'
      ? `Đã nhận hàng hoàn ${which}`
      : `${Object.values(NEXT).find((n) => n.to === to)!.did} ${which}`
}
