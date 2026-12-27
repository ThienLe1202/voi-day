import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { CaretRightIcon, CheckIcon, CopyIcon, DotsThreeIcon } from '@phosphor-icons/react'
import { Thumb } from './Products'
import type { ReturnAsk } from './Return'
import { type Book, type Item, dong, shortDate } from './data'
import {
  NEXT,
  type Order,
  PAY,
  STATUS,
  type Status,
  canReopen,
  countOf,
  findVariant,
  isOut,
  isSale,
  levels,
  netOf,
  noPlace,
  payName,
  shortOrders,
  timeline,
  totalOf,
} from './shop'

/** Bốn mốc của một đơn giao hàng, theo thứ tự trạng thái. */
const STEPS = [
  { at: 'new', label: 'Đặt hàng' },
  { at: 'pack', label: 'Xác nhận' },
  { at: 'ship', label: 'Gửi hàng' },
  { at: 'done', label: 'Khách nhận' },
] as const

/** Đơn mua tại cửa hàng, đơn huỷ và đơn hoàn không có thanh mốc. */
export const isTracked = (o: Order) => o.channel !== 'Cửa hàng' && STEPS.some((s) => s.at === o.status)

/** Dòng ngay dưới trạng thái: mốc gần nhất có lưu ngày, và kênh bán. */
export function when(o: Order) {
  if (o.channel === 'Cửa hàng') return `Mua ngày ${shortDate(o.date)} tại cửa hàng${o.byOwner ? ', chủ shop bán' : ''}`
  const via = `qua ${o.channel === 'Web riêng' ? 'web riêng' : o.channel}`
  if (o.status === 'done' && o.received) return `Khách nhận ngày ${shortDate(o.received)} ${via}`
  if (isOut(o.status) && o.shipped) return `Gửi ngày ${shortDate(o.shipped)} ${via}`
  return `Đặt ngày ${shortDate(o.date)}${o.status === 'return' && o.shipped ? `, gửi ngày ${shortDate(o.shipped)}` : ''} ${via}`
}

/** Thanh bốn mốc của đơn, có ngày thật hoặc ngày dự kiến. */
export function Track({ order: o, marks }: { order: Order; marks: ReturnType<typeof timeline> }) {
  const at = STEPS.findIndex((s) => s.at === o.status)
  return (
    <ol className="track">
      {STEPS.map((s, i) => {
        const mark = marks[s.at],
          past = i <= at
        return (
          <li key={s.at} data-done={past ? '' : undefined} aria-current={i === at ? 'step' : undefined}>
            <i aria-hidden="true">{past && <CheckIcon size={14} weight="bold" />}</i>
            <span>
              {s.label}
              <span className="sr-only">{past ? ', đã xong' : ', chưa tới'}</span>
            </span>
            {mark ? (
              <small>
                {mark.late ? 'Hẹn ' : !mark.sure && (past ? 'Khoảng ' : 'Dự kiến ')}
                <b>{shortDate(mark.date)}</b>
                {mark.late && <em>Trễ {mark.late} ngày</em>}
              </small>
            ) : (
              s.at === 'ship' && <small>Chờ nhập hàng</small>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** Nơi nhận của đơn trên mạng. Sửa được cho tới khi đơn rời kho. */
function Place({ order: o, onSave, onCopy }: { order: Order; onSave?: (place: string) => void; onCopy: () => void }) {
  const none = noPlace(o)
  const [text, setText] = useState<string | null>(null)
  const edit = useRef<HTMLButtonElement>(null)
  const close = () => {
    setText(null)
    setTimeout(() => edit.current?.focus())
  }
  return (
    <div className="to">
      <h2 className="text-subhead">Giao đến</h2>
      {text === null ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p id="order-place" className={none ? 'text-danger' : undefined}>
            {none ? 'Chưa có địa chỉ, thêm rồi mới giao cho vận chuyển được.' : o.place}
          </p>
          {!none && (
            <Button variant="secondary" size="sm" onClick={onCopy}>
              <CopyIcon size={14} />
              Chép địa chỉ
            </Button>
          )}
          {onSave && (
            <Button
              ref={edit}
              variant={none ? 'default' : 'secondary'}
              size="sm"
              onClick={() => setText(none ? '' : o.place)}
            >
              {none ? 'Thêm địa chỉ' : 'Sửa địa chỉ'}
            </Button>
          )}
        </div>
      ) : (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim()) return
            onSave?.(text.trim())
            close()
          }}
          onKeyDown={(e) => e.key === 'Escape' && close()}
        >
          <Input
            autoFocus
            className="min-w-0 grow basis-[220px] max-[560px]:basis-full"
            aria-label="Địa chỉ giao hàng"
            placeholder="Số nhà, đường, quận, tỉnh thành"
            maxLength={80}
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button size="lg" type="submit" disabled={!text.trim()}>
            Lưu
          </Button>
          <Button variant="secondary" size="lg" type="button" onClick={close}>
            Huỷ
          </Button>
        </form>
      )}
    </div>
  )
}

/** Lời dặn khi giao. Thêm và sửa được cho tới khi đơn rời kho. */
function DeliveryNote({ order: o, onSave }: { order: Order; onSave?: (note: string) => void }) {
  const [text, setText] = useState<string | null>(null)
  const edit = useRef<HTMLButtonElement>(null)
  const close = () => {
    setText(null)
    setTimeout(() => edit.current?.focus())
  }
  if (!o.note && !onSave) return null
  return (
    <div className="to">
      <h2 className="text-subhead">Ghi chú giao hàng</h2>
      {text === null ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className={o.note ? 'min-w-0 break-words' : 'text-muted-foreground'}>{o.note ?? 'Chưa có lời dặn nào.'}</p>
          {onSave && (
            <Button ref={edit} variant="secondary" size="sm" onClick={() => setText(o.note ?? '')}>
              {o.note ? 'Sửa ghi chú' : 'Thêm ghi chú'}
            </Button>
          )}
        </div>
      ) : (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            onSave?.(text.trim())
            close()
          }}
          onKeyDown={(e) => e.key === 'Escape' && close()}
        >
          <Input
            autoFocus
            className="min-w-0 grow basis-[220px] max-[560px]:basis-full"
            aria-label="Ghi chú giao hàng"
            placeholder="Ví dụ: gọi trước khi giao"
            maxLength={120}
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button size="lg" type="submit">
            Lưu
          </Button>
          <Button variant="secondary" size="lg" type="button" onClick={close}>
            Huỷ
          </Button>
        </form>
      )}
    </div>
  )
}

/** Vì sao đơn huỷ hoặc hoàn không còn thu tiền. */
export const refundNote = (o: Order, item?: Item) =>
  o.status === 'cancel'
    ? 'Đơn đã huỷ nên không thu tiền.'
    : o.status === 'back'
      ? item?.done
        ? 'Tiền được hoàn cho khách khi shop nhận lại hàng.'
        : 'Khoản tiền chưa về đã rút khỏi dự báo.'
      : o.refundBy === 'bank'
        ? 'Khách đã hoàn hàng, shop trả tiền bằng chuyển khoản.'
        : 'Khách đã hoàn hàng, tiền được rút khỏi sổ.'

/** Những điều cần biết để xử lý một đơn, dùng chung cho trang trên máy tính và trên điện thoại. */
export function orderFacts(book: Book, o: Order, item?: Item) {
  const all = levels(book),
    next = NEXT[o.status],
    short = shortOrders(book, all).get(o.id)
  const taken =
    short && Object.keys(short).every((id) => all[id].on >= countOf(o.lines.filter((l) => l.variant === id)))
  // Món thiếu nào chưa đặt thì mở Nhập hàng cho món đó, đã đặt hết thì mở đơn nhập đang về.
  const lacking = Object.keys(short ?? {}),
    coming = (id: string) => book.purchases.find((p) => p.status === 'wait' && p.lines.some((l) => l.variant === id)),
    unbought = lacking.find((id) => !coming(id)),
    arriving = lacking.length > 0 && !unbought ? coming(lacking[0]) : undefined
  const marks = timeline(book, o, short),
    store = o.channel === 'Cửa hàng',
    waiting = o.status === 'new' || o.status === 'pack',
    phone = book.customers.find((c) => c.id === o.customerId)?.phone
  const money =
    isOut(o.status) && item
      ? item.done
        ? `Tiền đã về ngày ${shortDate(item.date)}`
        : `Tiền dự kiến về ngày ${shortDate(item.date)}`
      : waiting
        ? 'Tiền được đưa vào dự báo khi giao cho vận chuyển.'
        : ''
  return { next, short, taken, lacking, coming, unbought, arriving, marks, store, waiting, phone, money }
}

export type OrderPageProps = {
  order: Order
  book: Book
  item?: Item
  /** trang đã mở đơn này, để quay lại đúng chỗ */ from: { href: string; label: string }
  onOpen: (id: string) => void
  onStatus: (to: Status) => void
  /** gỡ báo thiếu hàng của nhân viên */ onFound: () => void
  /** `need` là các phân loại thiếu chưa đặt nhập */ onBuy: (product: string, need: string[]) => void
  /** huỷ và hoàn đều hỏi lại trước */ onAsk: (ask: ReturnAsk) => void
  onReopen: () => void
  onPlace: (place: string) => void
  onNote: (note: string) => void
  onCopy: (text: string, done: string) => void
}

export function OrderPage({
  order: o,
  book,
  item,
  from,
  onOpen,
  onStatus,
  onFound,
  onBuy,
  onAsk,
  onReopen,
  onPlace,
  onNote,
  onCopy,
}: OrderPageProps) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [])
  const { next, short, taken, lacking, coming, unbought, arriving, marks, store, waiting, phone, money } = orderFacts(
    book,
    o,
    item,
  )
  const supply = unbought ? (
    <Button
      size="sm"
      onClick={() =>
        onBuy(
          findVariant(book, unbought).product.id,
          lacking.filter((id) => !coming(id)),
        )
      }
    >
      Nhập hàng
    </Button>
  ) : (
    arriving && (
      <Button variant="secondary" size="sm" onClick={() => onOpen(arriving.id)}>
        Xem đơn nhập {arriving.code}
      </Button>
    )
  )
  return (
    <article className="order">
      <nav className="crumbs" aria-label="Vị trí trang">
        <a href={from.href}>{from.label}</a>
        <CaretRightIcon size={12} aria-hidden="true" />
        <span aria-current="page">Đơn {o.code}</span>
      </nav>
      <div className="cols">
        <section className="journey" aria-label="Hành trình đơn">
          <header>
            <div>
              <h1 ref={title} tabIndex={-1} className="text-title">
                {STATUS[o.status].label}
              </h1>
              <p>{when(o)}</p>
            </div>
            {o.status === 'back' && (
              <Button size="lg" onClick={() => onAsk('got')}>
                Đã nhận hàng hoàn
              </Button>
            )}
            {next && (
              <div className="flex items-center gap-2">
                <Button
                  size="lg"
                  disabled={o.status === 'pack' && (!!short || noPlace(o))}
                  aria-describedby={short ? 'order-short' : noPlace(o) ? 'order-place' : undefined}
                  onClick={() => onStatus(next.to)}
                >
                  {next.label}
                </Button>
                {waiting && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="secondary" size="icon-lg" aria-label="Việc khác với đơn này">
                        <DotsThreeIcon size={20} weight="bold" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem variant="destructive" onSelect={() => onAsk('cancel')}>
                        Huỷ đơn
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            )}
          </header>
          {o.missing && short ? (
            <div id="order-short" className="lack flex flex-wrap items-center gap-x-4 gap-y-2">
              <p>
                Nhân viên đóng gói báo không tìm thấy{' '}
                {o.missing
                  .map((id) => {
                    const f = findVariant(book, id)
                    return `${f.product.name}, ${f.variant.name}`
                  })
                  .join('; ')}
                .
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={onFound}>
                  Đã tìm thấy hàng
                </Button>
                {supply}
              </div>
            </div>
          ) : (
            short && (
              <div id="order-short" className="lack flex flex-wrap items-center gap-x-4 gap-y-2">
                <p>
                  {taken ? 'Hàng trong kho đang giữ cho đơn đặt trước.' : 'Kho không đủ hàng.'}{' '}
                  {arriving
                    ? `Hàng đang về, hẹn giao ${shortDate(arriving.expected)}.`
                    : 'Nhập thêm rồi mới gửi được đơn này.'}
                </p>
                {supply}
              </div>
            )
          )}
          {isTracked(o) && <Track order={o} marks={marks} />}
          {!store && (
            <>
              <Place
                order={o}
                onSave={waiting ? onPlace : undefined}
                onCopy={() => onCopy(o.place, 'Đã chép địa chỉ')}
              />
              <DeliveryNote order={o} onSave={waiting ? onNote : undefined} />
            </>
          )}
          <h2 className="text-subhead">{countOf(o.lines)} sản phẩm</h2>
          <ul className="lines">
            {o.lines.map((l) => {
              const { product, variant } = findVariant(book, l.variant),
                have = short?.[l.variant]
              return (
                <li key={l.variant}>
                  <Thumb p={product} color={variant.name} />
                  <span>
                    <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(product.id)}>
                      {product.name}
                    </Button>
                    <small>
                      {variant.name}
                      {have !== undefined && (
                        <em>
                          , chỉ giữ được {have} trên {l.qty}
                        </em>
                      )}
                    </small>
                  </span>
                  <b className="money">
                    {dong(l.qty * l.price)}
                    {l.qty > 1 && (
                      <small>
                        {l.qty} × {dong(l.price)}
                      </small>
                    )}
                  </b>
                </li>
              )
            })}
          </ul>
        </section>
        <div className="side">
          <section>
            <h2 className="text-subhead">Khách hàng</h2>
            <p>
              {o.customerId ? (
                <Button
                  variant="inline"
                  size="inline"
                  className="rowbtn font-medium"
                  onClick={() => onOpen(o.customerId!)}
                >
                  {o.customer}
                </Button>
              ) : (
                o.customer
              )}
            </p>
            {phone && <p className="soft num">{phone}</p>}
            {store && o.customerId && o.place !== 'Mua tại cửa hàng' && <p className="soft">{o.place}</p>}
          </section>
          <section>
            <h2 className="text-subhead">Tiền đơn hàng</h2>
            <dl>
              <div>
                <dt>Tổng tiền</dt>
                <dd className="money">{dong(totalOf(o.lines))}</dd>
              </div>
              {isSale(o) && (
                <>
                  <div>
                    <dt>{o.fee ? 'Phí kênh ước tính' : 'Phí kênh'}</dt>
                    <dd className="money">{o.fee ? `−${dong(o.fee)}` : 'Không có'}</dd>
                  </div>
                  <div className="net">
                    <dt>Thực nhận</dt>
                    <dd className="money">{dong(netOf(o))}</dd>
                  </div>
                </>
              )}
            </dl>
            {o.partOf && <p className="soft">Khách trả một phần của đơn {o.partOf}.</p>}
            {o.swapFor && <p className="soft">Đổi hàng từ đơn {o.swapFor}.</p>}
            {o.reason && <p className="soft">Lý do: {o.reason.toLowerCase()}.</p>}
            {!isSale(o) && <p className="soft">{refundNote(o, item)}</p>}
          </section>
          {(o.pay || money) && (
            <section>
              <h2 className="text-subhead">Thanh toán</h2>
              {o.pay && (
                <p>
                  {o.deposit ? `Đặt cọc ${dong(o.deposit.amount)} bằng ${PAY[o.deposit.by].toLowerCase()}` : payName(o)}
                  {o.due &&
                    !o.deposit &&
                    isSale(o) &&
                    !item?.done &&
                    `, hẹn trả ngày ${shortDate(item?.date ?? o.due)}`}
                </p>
              )}
              {o.deposit && isSale(o) && item && !item.done && (
                <p className="soft">
                  Còn phải thu {dong(item.amount)}, hẹn trả ngày {shortDate(item.date)}
                </p>
              )}
              {money && !(o.due && !item?.done) && <p className={o.pay ? 'soft' : ''}>{money}</p>}
              {isOut(o.status) && item && (
                <Button
                  variant="link"
                  size="inline"
                  className="mt-1 text-left whitespace-normal"
                  onClick={() => onOpen(item.id)}
                >
                  {item.name}
                </Button>
              )}
            </section>
          )}
          {isOut(o.status) && o.status !== 'back' && (
            <section>
              <Button variant="destructive" size="lg" onClick={() => onAsk(store ? 'store' : 'back')}>
                Khách hoàn hàng
              </Button>
            </section>
          )}
          {canReopen(o) && (
            <section>
              <Button variant="secondary" size="lg" onClick={onReopen}>
                Mở lại đơn
              </Button>
              <p className="soft mt-2">
                {o.status === 'cancel'
                  ? `Đơn về lại ${o.confirmed ? 'Chờ đóng gói' : 'Chờ xác nhận'}.`
                  : o.status === 'back'
                    ? `Khách không hoàn nữa, đơn về lại ${o.was === 'done' ? 'Hoàn tất' : 'Đang giao'}.`
                    : 'Chưa nhận được hàng, đơn về lại Đang hoàn về.'}
              </p>
            </section>
          )}
        </div>
      </div>
    </article>
  )
}
