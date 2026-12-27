import { useState } from 'react'
import { matches } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BankIcon, CaretRightIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import { summary } from './Orders'
import { Thumb } from './Products'
import type { SlipTask } from './Slip'
import { CartLines, Stepper, VariantDialog, addLine, isOver } from './Sell'
import { type Book, dayLabel, dong, offsetOf } from './data'
import { type Line, type Order, PAY, countOf, findVariant, levels, totalOf } from './shop'
import { openShift, shiftStats } from './store'
import { PageHead } from './views'
import { Page, useApp } from '@/components/mobile'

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
  by: 'cash' | 'bank'
}

/** Số ngày khách được đổi, trả tính từ ngày mua. */
export const RETURN_DAYS = 30
/** Nhân viên đổi trả được đơn tại quầy trong 30 ngày. Đơn đội nhóm do chủ shop xử lý. */
export const swappable = (o: Order) =>
  o.channel === 'Cửa hàng' && o.status === 'done' && o.pay !== 'later' && offsetOf(o.date) >= -RETURN_DAYS

export function SwapView({
  book,
  code,
  onDone,
  onBack,
}: {
  book: Book
  /** mã đơn mở từ ô tìm nhanh */ code?: string
  onDone: (r: SwapResult) => void
  /** nút quay lại trên điện thoại */ onBack: () => void
}) {
  const app = useApp()
  const [query, setQuery] = useState(code ?? '')
  const [id, setId] = useState(() => book.orders.find((o) => o.code === code)?.id)
  /** Đơn chỉ có một loại thì đánh dấu sẵn loại đó. */
  const only = (o?: Order): Record<string, number> => (o?.lines.length === 1 ? { [o.lines[0].variant]: 1 } : {})
  const [back, setBack] = useState(() => only(book.orders.find((o) => o.code === code)))
  const [way, setWay] = useState('swap')
  const [lines, setLines] = useState<Line[]>([])
  const [reason, setReason] = useState(REASONS[0])
  /** hàng lỗi thì để riêng, không bán lại */ const [broken, setBroken] = useState(false)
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
  const finish = order && (
    <Button
      size="lg"
      disabled={!ready}
      onClick={() => onDone({ order, back, lines: swapping ? lines : [], reason, broken, by })}
    >
      {swapping ? 'Xong, đổi hàng' : 'Xong, trả tiền'}
    </Button>
  )
  const body = (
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
              Đơn {order.code}, bán {soldOn(order)}.{' '}
              {order.pay && (
                <>
                  Khách trả <b>{PAY[order.pay].toLowerCase()}</b>.
                </>
              )}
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
              <Select
                value={reason}
                onValueChange={(r) => {
                  setReason(r)
                  // Lý do gợi ý sẵn tình trạng, nhân viên xem hàng rồi vẫn sửa được.
                  setBroken(r === 'Hàng lỗi')
                }}
              >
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
            <div className="field">
              <span className="text-sm font-medium">Tình trạng hàng trả</span>
              <Segmented value={broken ? 'yes' : 'no'} onValueChange={(v) => setBroken(v === 'yes')}>
                <SegmentedItem value="no">Còn bán được</SegmentedItem>
                <SegmentedItem value="yes">Lỗi, hư</SegmentedItem>
              </Segmented>
              <span className="text-meta text-muted-foreground">
                {broken ? 'Để riêng, không cộng vào tồn.' : 'Cộng lại vào tồn ở cửa hàng.'}
              </span>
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
          {!choice && ready && (
            <div className="field mt-4">
              <span className="text-sm font-medium">Trả lại khách bằng</span>
              <span className="flex items-center gap-2 text-sm">
                <BankIcon size={16} className="text-muted-foreground" />
                Chuyển khoản
              </span>
              <span className="text-meta text-muted-foreground">Đơn này khách đã trả bằng chuyển khoản.</span>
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
          {!app && finish}
        </aside>
      )}
    </div>
  )
  const picker = picking && first && (
    <VariantDialog
      any
      book={book}
      all={all}
      product={first}
      lines={lines}
      label="Chọn món này"
      onClose={() => setPicking(false)}
      onPick={(p, v, n) => {
        setLines(addLine(lines, p, v, n))
        setPicking(false)
      }}
    />
  )
  if (app)
    return (
      <>
        <Page title="Đổi, trả hàng" onBack={onBack} footer={finish}>
          {body}
        </Page>
        {picker}
      </>
    )
  return (
    <>
      <PageHead title="Đổi, trả hàng" note="Tìm đơn đã bán, chọn món khách mang lại, rồi chọn đổi hay trả tiền." />
      {body}
      {picker}
    </>
  )
}

/** Đổi trả xong: nhắc số tiền phải đưa hoặc thu của khách và cho in phiếu, giống lúc vừa thu tiền. */
export function SwappedDialog({
  task: { order: o, swap },
  onPrint,
  onClose,
}: {
  task: SlipTask
  onPrint: () => void
  onClose: () => void
}) {
  if (!swap) return null
  const { more, by, from, fresh } = swap
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[420px]" aria-describedby={undefined}>
        <DialogTitle>{fresh.length ? 'Đã đổi hàng' : 'Đã trả tiền'}</DialogTitle>
        <div>
          <div className="text-meta text-muted-foreground">
            {!more
              ? 'Hai bên bằng tiền nhau'
              : `${more > 0 ? 'Thu thêm của khách' : 'Trả lại khách'} bằng ${PAY[by].toLowerCase()}`}
          </div>
          <div className="money text-display">{dong(Math.abs(more))}</div>
        </div>
        <dl className="result mt-0">
          <dt>Đơn cũ</dt>
          <dd>{from}</dd>
          {fresh.length > 0 && (
            <>
              <dt>Đơn mới</dt>
              <dd>{o.code}</dd>
            </>
          )}
          <dt>Khách</dt>
          <dd>{o.customer}</dd>
        </dl>
        <div data-actions="" className="flex justify-end gap-3">
          <Button variant="secondary" size="lg" onClick={onPrint}>
            In phiếu đổi, trả
          </Button>
          <Button size="lg" autoFocus onClick={onClose}>
            Xong
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
