import { useState } from 'react'
import { matches } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CaretRightIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import { summary } from './Orders'
import { Thumb } from './Products'
import { CartLines, Stepper, VariantDialog, addLine, isOver } from './Sell'
import { type Book, dayLabel, dong, offsetOf } from './data'
import { type Line, type Order, PAY, countOf, findVariant, levels, totalOf } from './shop'
import { openShift, shiftStats } from './store'
import { PageHead } from './views'

const REASONS = ['Không vừa size', 'Khách đổi ý', 'Hàng lỗi', 'Lý do khác']
const soldOn = (o: Order) => {
  const d = dayLabel(o.date)
  return d.startsWith('Hôm') ? d.toLowerCase() : d
}

export type SwapResult = {
  order: Order
  back: Record<string, number>
  lines: Line[]
  reason: string
  broken: boolean
  by?: 'cash' | 'bank'
}

/** Nhân viên đổi trả được đơn tại quầy trong 30 ngày. Đơn đội nhóm do chủ shop xử lý. */
export const swappable = (o: Order) =>
  o.channel === 'Cửa hàng' && o.status === 'done' && o.pay !== 'later' && offsetOf(o.date) > -31

export function SwapView({
  book,
  code,
  onDone,
}: {
  book: Book
  /** mã đơn mở từ ô tìm nhanh */ code?: string
  onDone: (r: SwapResult) => void
}) {
  const [query, setQuery] = useState(code ?? '')
  const [id, setId] = useState(() => book.orders.find((o) => o.code === code)?.id)
  /** Đơn chỉ có một loại thì đánh dấu sẵn loại đó. */
  const only = (o?: Order): Record<string, number> => (o?.lines.length === 1 ? { [o.lines[0].variant]: 1 } : {})
  const [back, setBack] = useState(() => only(book.orders.find((o) => o.code === code)))
  const [way, setWay] = useState('swap')
  const [lines, setLines] = useState<Line[]>([])
  const [reason, setReason] = useState(REASONS[0])
  /** cách trả phần chênh, để trống thì theo đơn cũ */
  const [typedBy, setBy] = useState<'cash' | 'bank'>()
  const [picking, setPicking] = useState(false)
  const order = book.orders.find((o) => o.id === id && o.status === 'done'),
    all = levels(book)
  const phoneOf = (o: Order) => book.customers.find((c) => c.id === o.customerId)?.phone ?? ''
  const hits =
    !order && query.trim()
      ? book.orders.filter((o) =>
          matches(`${o.code} ${o.customer} ${phoneOf(o)} ${phoneOf(o).replace(/ /g, '')}`, query),
        )
      : []
  const found = hits.filter(swappable).slice(0, 6),
    blocked = hits.find((o) => o.code.toLowerCase() === query.trim().toLowerCase() && !swappable(o))
  const why =
    blocked &&
    (blocked.status === 'return'
      ? 'đã hoàn hàng'
      : blocked.status === 'cancel'
        ? 'đã huỷ'
        : blocked.channel !== 'Cửa hàng'
          ? `bán qua ${blocked.channel}, chủ shop xử lý hoàn hàng`
          : blocked.pay === 'later'
            ? 'là đơn đội nhóm đặt cọc, chủ shop xử lý'
            : 'đã quá 30 ngày')
  const choose = (o: Order) => {
    setId(o.id)
    setQuery(o.code)
    setBack(only(o))
    setLines([])
  }
  const returned = order ? order.lines.filter((l) => back[l.variant]).map((l) => ({ ...l, qty: back[l.variant] })) : []
  const swapping = way === 'swap',
    worth = totalOf(returned),
    fresh = swapping ? totalOf(lines) : 0,
    more = fresh - worth,
    broken = reason === 'Hàng lỗi',
    shift = openShift(book),
    canCash = more >= 0 || (!!shift && shiftStats(book, shift).expected >= -more),
    /** đơn trả chuyển khoản thì tiền hoàn cũng chuyển khoản */ choice = swapping || order?.pay === 'cash',
    picked = (choice && typedBy) || (order?.pay === 'cash' ? 'cash' : 'bank'),
    by = canCash ? picked : 'bank',
    cash = by === 'cash'
  const over = swapping && isOver(lines, all),
    ready = returned.length > 0 && (!swapping || lines.length > 0) && !over
  const first = returned[0] && findVariant(book, returned[0].variant).product
  const stock = broken
    ? 'Hàng lỗi để riêng, không cộng lại vào cửa hàng.'
    : `${countOf(returned)} món khách trả được cộng lại vào cửa hàng.`
  const moved = swapping ? ` ${countOf(lines)} món mới được trừ ra.` : ''
  const till = !more
    ? 'Két không đổi.'
    : cash
      ? `Két ${more > 0 ? 'thêm' : 'bớt'} ${dong(Math.abs(more))}.`
      : `${swapping ? 'Phần chênh' : 'Tiền trả khách'} chuyển khoản, két không đổi.`
  return (
    <>
      <PageHead title="Đổi, trả hàng" note="Tìm đơn đã bán, chọn món khách mang lại, rồi chọn đổi hay trả tiền." />
      <div className="swap">
        <section className="flex min-w-0 flex-col gap-4">
          <InputGroup>
            <InputGroupInput
              type="search"
              autoFocus={!code}
              placeholder="Mã đơn, tên khách hoặc số điện thoại"
              aria-label="Tìm đơn đã bán"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setId(undefined)
                setBack({})
                setLines([])
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && found[0]) {
                  e.preventDefault()
                  choose(found[0])
                }
              }}
            />
            <InputGroupAddon>
              <MagnifyingGlassIcon size={16} />
            </InputGroupAddon>
          </InputGroup>
          {found.length > 0 && (
            <div className="found">
              {found.map((o) => {
                const s = summary(book, o)
                return (
                  <button type="button" key={o.id} onClick={() => choose(o)}>
                    <span>
                      {o.code}, {o.customer}
                      <small>
                        {s.text} {s.more}
                      </small>
                    </span>
                    <small>{soldOn(o)}</small>
                    <CaretRightIcon size={14} />
                  </button>
                )
              })}
            </div>
          )}
          {!order && blocked && (
            <p className="text-sm text-danger">
              Đơn {blocked.code} {why}.
            </p>
          )}
          {!order && query.trim() && !hits.length && (
            <p className="text-sm text-muted-foreground">Không tìm thấy đơn nào.</p>
          )}
          {!order && !found.length && !blocked && hits.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Không có đơn mua tại cửa hàng nào trong 30 ngày qua khớp với từ khoá này.
            </p>
          )}
          {!order && !query.trim() && (
            <p className="text-sm text-muted-foreground">Nhận đơn mua tại cửa hàng trong 30 ngày qua.</p>
          )}
          {order && (
            <>
              <p className="note m-0 block">
                Đơn {order.code}, bán {soldOn(order)}. {order.pay && `Khách trả ${PAY[order.pay].toLowerCase()}.`}
              </p>
              <div>
                <h2 className="text-subhead">Khách mang lại</h2>
                <ul className="lines">
                  {order.lines.map((l) => {
                    const { product: p, variant: v } = findVariant(book, l.variant),
                      n = back[l.variant] ?? 0
                    return (
                      <li key={l.variant}>
                        <Checkbox
                          aria-label={`${p.name}, ${v.name}`}
                          checked={n > 0}
                          onCheckedChange={(on) => setBack({ ...back, [l.variant]: on ? 1 : 0 })}
                        />
                        <Thumb p={p} color={v.name} />
                        <span>
                          {p.name}
                          <small>
                            {v.name}
                            {l.qty > 1 && `, đã mua ${l.qty}`}
                          </small>
                        </span>
                        {n > 0 && l.qty > 1 && (
                          <Stepper
                            label={`${p.name} khách trả`}
                            value={n}
                            max={l.qty}
                            onChange={(x) => setBack({ ...back, [l.variant]: Math.min(l.qty, x) })}
                          />
                        )}
                        <b className="money">{dong(l.price * Math.max(1, n))}</b>
                      </li>
                    )
                  })}
                </ul>
              </div>
              <div className="field">
                <span className="text-sm font-medium">Khách muốn</span>
                <Segmented value={way} onValueChange={setWay}>
                  <SegmentedItem value="swap">Đổi món khác</SegmentedItem>
                  <SegmentedItem value="refund">Trả tiền lại</SegmentedItem>
                </Segmented>
              </div>
              {swapping && (
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-subhead">Đổi sang</h2>
                    <Button variant="soft" size="sm" disabled={!first} onClick={() => setPicking(true)}>
                      {lines.length ? 'Thêm món khác' : 'Chọn món'}
                    </Button>
                  </div>
                  {lines.length ? (
                    <CartLines book={book} all={all} lines={lines} setLines={setLines} />
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {first ? 'Chọn món khách muốn lấy.' : 'Chọn món khách mang lại trước.'}
                    </p>
                  )}
                </div>
              )}
              <div className="field">
                <label className="text-sm font-medium" htmlFor="d-reason">
                  Lý do
                </label>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger className="w-full" id="d-reason">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REASONS.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
        </section>
        {order && (
          <aside className="tile" aria-label="Tóm tắt">
            <h2 className="text-subhead">Tóm tắt</h2>
            <dl className="result">
              <dt>Hàng khách trả</dt>
              <dd className="money">{worth ? `−${dong(worth)}` : dong(0)}</dd>
              {swapping && (
                <>
                  <dt>Hàng đổi mới</dt>
                  <dd className="money">{dong(fresh)}</dd>
                </>
              )}
              <dt className="total">{more < 0 ? 'Trả lại khách' : 'Khách trả thêm'}</dt>
              <dd className="total money">{dong(Math.abs(more))}</dd>
            </dl>
            {choice && ready && more !== 0 && (
              <div className="field mt-4">
                <span className="text-sm font-medium">{more > 0 ? 'Khách trả thêm bằng' : 'Trả lại khách bằng'}</span>
                <Segmented value={by} onValueChange={(v) => setBy(v as 'cash' | 'bank')}>
                  <SegmentedItem value="cash" disabled={!canCash}>
                    Tiền mặt
                  </SegmentedItem>
                  <SegmentedItem value="bank">Chuyển khoản</SegmentedItem>
                </Segmented>
                {!canCash && (
                  <span className="text-meta text-muted-foreground">
                    Két chỉ có {dong(shift ? shiftStats(book, shift).expected : 0)}, không đủ để trả tiền mặt.
                  </span>
                )}
              </div>
            )}
            <p className="mt-4 mb-4 text-meta text-muted-foreground">
              {ready
                ? `${stock}${moved} ${till}`
                : over
                  ? 'Có món đổi sang nhiều hơn số còn bán được.'
                  : !returned.length
                    ? 'Đánh dấu món khách mang lại.'
                    : 'Chọn món khách muốn đổi sang.'}
            </p>
            <Button
              size="lg"
              disabled={!ready}
              onClick={() => onDone({ order, back, lines: swapping ? lines : [], reason, broken, by })}
            >
              {swapping ? 'Xong, đổi hàng' : 'Xong, trả tiền'}
            </Button>
          </aside>
        )}
      </div>
      {picking && first && (
        <VariantDialog
          any
          book={book}
          all={all}
          product={first}
          lines={lines}
          label="Chọn món này"
          onClose={() => setPicking(false)}
          onPick={(p, v) => {
            setLines(addLine(lines, p, v))
            setPicking(false)
          }}
        />
      )}
    </>
  )
}
