import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { PrinterIcon } from '@phosphor-icons/react'
import { type Book, dong, shortDate } from './data'
import { Barcode } from './Barcode'
import { type Line, type Order, PAY, countOf, findVariant, payName, totalOf } from './shop'
import { RETURN_DAYS } from './Swap'

/** Phần đổi trả ghi trên phiếu. `from` là đơn khách mang lại, `more` dương là khách trả thêm. */
export type SwapNote = { from: string; back: Line[]; fresh: Line[]; more: number; by: 'cash' | 'bank'; reason: string }
export type SlipTask = {
  kind: 'bill' | 'parcel' | 'swap'
  order: Order
  given?: number
  swap?: SwapNote
  /** người in phiếu, dùng khi đơn không gắn với ca nào */ by?: string
}

const TITLES = {
  bill: ['In hoá đơn', 'Hoá đơn bán hàng'],
  parcel: ['In phiếu gửi', 'Phiếu gửi hàng'],
  swap: ['In phiếu đổi, trả', 'Phiếu đổi, trả hàng'],
}

/** Xem trước hoá đơn hoặc phiếu gửi rồi in. Khi in, trang chỉ còn lại tờ phiếu, xem @media print ở styles.css. */
export function SlipDialog({
  book,
  task: { kind, order: o, given, swap, by },
  onClose,
}: {
  book: Book
  task: SlipTask
  onClose: () => void
}) {
  const bill = kind === 'bill',
    parcel = kind === 'parcel',
    seller = o.byOwner ? 'Chủ shop' : (by ?? book.shifts.find((s) => s.id === o.shiftId)?.staff),
    total = totalOf(o.lines),
    phone = book.customers.find((c) => c.id === o.customerId)?.phone
  const list = (lines: Line[]) => (
    <ul>
      {lines.map((l) => {
        const { product, variant } = findVariant(book, l.variant)
        return (
          <li key={l.variant}>
            <span>
              {product.name}
              <small>
                {variant.name}
                {!parcel && `, ${l.qty} × ${dong(l.price)}`}
              </small>
            </span>
            <b className="money">{parcel ? `× ${l.qty}` : dong(l.qty * l.price)}</b>
          </li>
        )
      })}
    </ul>
  )
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[400px]" aria-describedby={undefined}>
        <DialogTitle>{TITLES[kind][0]}</DialogTitle>
        <div className="slip">
          <header>
            <b>Sân Nhà Sport</b>
            <span>{TITLES[kind][1]}</span>
          </header>
          <dl>
            <dt>{swap?.fresh.length ? 'Đơn mới' : 'Đơn'}</dt>
            <dd>{o.code}</dd>
            {!!swap?.fresh.length && (
              <>
                <dt>Đổi từ đơn</dt>
                <dd>{swap.from}</dd>
              </>
            )}
            <dt>{parcel ? 'Ngày' : 'Thời gian'}</dt>
            <dd>
              {!parcel && o.at && `${o.at}, `}
              {shortDate(o.date)}
            </dd>
            {!parcel ? (
              <>
                {seller && (
                  <>
                    <dt>Thu ngân</dt>
                    <dd>{seller}</dd>
                  </>
                )}
                <dt>Khách</dt>
                <dd>{o.customer}</dd>
              </>
            ) : (
              <>
                <dt>Kênh bán</dt>
                <dd>{o.channel}</dd>
                <dt>Người nhận</dt>
                <dd>{o.customer}</dd>
                {phone && (
                  <>
                    <dt>Điện thoại</dt>
                    <dd>{phone}</dd>
                  </>
                )}
                <dt>Nơi nhận</dt>
                <dd>{o.place}</dd>
                {o.note && (
                  <>
                    <dt>Ghi chú</dt>
                    <dd>{o.note}</dd>
                  </>
                )}
              </>
            )}
          </dl>
          {swap ? (
            <>
              <h3>Khách trả lại</h3>
              {list(swap.back)}
              {swap.fresh.length > 0 && (
                <>
                  <h3>Đổi sang</h3>
                  {list(swap.fresh)}
                </>
              )}
            </>
          ) : (
            list(o.lines)
          )}
          <dl>
            {swap ? (
              <>
                <dt>
                  <b>{swap.more < 0 ? 'Trả lại khách' : 'Khách trả thêm'}</b>
                </dt>
                <dd className="money">
                  <b>{dong(Math.abs(swap.more))}</b>
                </dd>
                {swap.more !== 0 && (
                  <>
                    <dt>Bằng</dt>
                    <dd>{PAY[swap.by]}</dd>
                  </>
                )}
                <dt>Lý do</dt>
                <dd>{swap.reason}</dd>
              </>
            ) : bill ? (
              <>
                <dt>
                  <b>Tổng tiền</b>
                </dt>
                <dd className="money">
                  <b>{dong(total)}</b>
                </dd>
                {o.pay && (
                  <>
                    <dt>Trả bằng</dt>
                    <dd>{payName(o)}</dd>
                  </>
                )}
                {!!given && (
                  <>
                    <dt>Khách đưa</dt>
                    <dd className="money">{dong(given)}</dd>
                    <dt>Tiền thối</dt>
                    <dd className="money">{dong(given - total)}</dd>
                  </>
                )}
              </>
            ) : (
              <>
                <dt>
                  <b>Số món</b>
                </dt>
                <dd>
                  <b>{countOf(o.lines)}</b>
                </dd>
              </>
            )}
          </dl>
          <footer>
            <Barcode code={o.code} />
            <span className="num">{o.code}</span>
            {bill && <small>Đổi, trả tại cửa hàng trong {RETURN_DAYS} ngày kể từ ngày mua.</small>}
          </footer>
        </div>
        <div data-actions="" className="flex justify-end gap-3">
          <Button variant="secondary" size="lg" onClick={onClose}>
            Đóng
          </Button>
          <Button size="lg" onClick={() => print()}>
            <PrinterIcon size={16} />
            In
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
