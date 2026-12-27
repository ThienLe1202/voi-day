import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { PrinterIcon } from '@phosphor-icons/react'
import { type Book, dong, shortDate } from './data'
import { type Order, PAY, countOf, findVariant, totalOf } from './shop'

export type SlipTask = { kind: 'bill' | 'parcel'; order: Order; given?: number }

/** Xem trước hoá đơn hoặc phiếu gửi rồi in. Khi in, trang chỉ còn lại tờ phiếu, xem @media print ở styles.css. */
export function SlipDialog({
  book,
  task: { kind, order: o, given },
  onClose,
}: {
  book: Book
  task: SlipTask
  onClose: () => void
}) {
  const bill = kind === 'bill',
    total = totalOf(o.lines),
    phone = book.customers.find((c) => c.id === o.customerId)?.phone
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[400px]" aria-describedby={undefined}>
        <DialogTitle>{bill ? 'In hoá đơn' : 'In phiếu gửi'}</DialogTitle>
        <div className="slip">
          <header>
            <b>Sân Nhà Sport</b>
            <span>{bill ? 'Hoá đơn bán hàng' : 'Phiếu gửi hàng'}</span>
          </header>
          <dl>
            <dt>Đơn</dt>
            <dd>{o.code}</dd>
            <dt>Ngày</dt>
            <dd>{shortDate(o.date)}</dd>
            {bill ? (
              <>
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
          <ul>
            {o.lines.map((l) => {
              const { product, variant } = findVariant(book, l.variant)
              return (
                <li key={l.variant}>
                  <span>
                    {product.name}
                    <small>
                      {variant.name}
                      {bill && `, ${l.qty} × ${dong(l.price)}`}
                    </small>
                  </span>
                  <b className="money">{bill ? dong(l.qty * l.price) : `× ${l.qty}`}</b>
                </li>
              )
            })}
          </ul>
          <dl>
            {bill ? (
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
                    <dd>{PAY[o.pay]}</dd>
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
