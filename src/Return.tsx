import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { type Book, dong } from './data'
import { type Order, cashIn, countOf, netOf, receiveBack, sendBack, setStatus, takeBack } from './shop'
import { openShift, shiftStats } from './store'

/** Việc cần hỏi lại: huỷ đơn, khách báo hoàn, shop nhận lại hàng hoàn, hoặc khách mang hàng tới cửa hàng trả. */
export type ReturnAsk = 'cancel' | 'back' | 'got' | 'store'
const REASONS = ['Giao không thành công', 'Khách đổi ý', 'Không vừa size', 'Hàng lỗi', 'Lý do khác']
const TITLE: Record<ReturnAsk, string> = {
  cancel: 'Huỷ đơn',
  back: 'Khách hoàn đơn',
  got: 'Đã nhận hàng hoàn của đơn',
  store: 'Khách trả hàng, đơn',
}
const ACTION: Record<ReturnAsk, string> = {
  cancel: 'Huỷ đơn',
  back: 'Khách hoàn hàng',
  got: 'Đã nhận hàng',
  store: 'Nhận hàng và hoàn tiền',
}

export function ReturnDialog({
  ask,
  order: o,
  book,
  onClose,
  onSave,
}: {
  ask: ReturnAsk
  order: Order
  book: Book
  onClose: () => void
  onSave: (text: string, next: Book) => void
}) {
  const reasons = ask === 'store' || o.status === 'done' ? REASONS.slice(1) : REASONS,
    [reason, setReason] = useState(reasons[0]),
    [broken, setBroken] = useState(o.reason === 'Hàng lỗi' ? 'yes' : 'no')
  const total = cashIn(o),
    count = countOf(o.lines),
    paid = !!book.items.find((t) => t.id === o.itemId)?.done
  const shift = openShift(book),
    cashPaid = ask === 'store' && total > 0,
    till = shift ? shiftStats(book, shift).expected : 0,
    canCash = !!shift && till >= total
  const [by, setBy] = useState(canCash ? 'cash' : 'bank')
  const run = () => {
    const bad = broken === 'yes'
    if (ask === 'cancel') onSave(`Đã huỷ đơn ${o.code}`, setStatus(book, o.id, 'cancel'))
    else if (ask === 'back') onSave(`Đơn ${o.code} đang hoàn về`, sendBack(book, o.id, reason))
    else if (ask === 'got') onSave(`Đã nhận hàng hoàn đơn ${o.code}`, receiveBack(book, o.id, bad))
    else
      onSave(
        `Đã nhận hàng trả đơn ${o.code}`,
        takeBack(
          book,
          o.id,
          Object.fromEntries(o.lines.map((l) => [l.variant, l.qty])),
          reason,
          bad,
          cashPaid && by === 'bank' ? 'bank' : undefined,
        ),
      )
  }
  const rest = o.deposit ? netOf(o) - o.deposit.amount : 0,
    teamNote =
      (o.deposit?.by === 'bank' ? ` Hoàn lại tiền cọc ${dong(o.deposit.amount)} bằng chuyển khoản.` : '') +
      (rest ? (paid ? ` Hoàn phần đã thu sau ${dong(rest)}.` : ` Bỏ khoản còn phải thu ${dong(rest)}.`) : '')
  const note = {
    cancel: `${count} món đang giữ cho đơn này được trả lại để bán. Bấm nhầm thì mở lại đơn được.`,
    back: `Tồn kho chỉ tăng khi bạn nhận lại hàng. ${paid ? 'Tiền đã nhận được hoàn cho khách lúc đó.' : 'Khoản tiền chưa về được rút khỏi dự báo ngay.'}`,
    got: `${broken === 'yes' ? 'Hàng lỗi để riêng, không cộng lại vào kho.' : `${count} món được cộng lại vào kho.`}${paid ? ` Ghi khoản hoàn tiền ${dong(netOf(o))}.` : ''}`,
    store: `${broken === 'yes' ? 'Hàng lỗi để riêng, không cộng lại vào cửa hàng.' : `${count} món được cộng lại vào cửa hàng.`}${o.deposit ? teamNote : ''}`,
  }[ask]
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[440px]" aria-describedby="r-note">
        <DialogTitle className="pr-8 text-heading">
          {TITLE[ask]} {o.code}
          {ask === 'cancel' && '?'}
        </DialogTitle>
        <div className="flex flex-col gap-4">
          {(ask === 'back' || ask === 'store') && (
            <div className="field">
              <label className="text-sm font-medium" htmlFor="r-reason">
                Lý do
              </label>
              <Select
                value={reason}
                onValueChange={(v) => {
                  setReason(v)
                  setBroken(v === 'Hàng lỗi' ? 'yes' : 'no')
                }}
              >
                <SelectTrigger className="w-full" id="r-reason">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {reasons.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {(ask === 'got' || ask === 'store') && (
            <div className="field">
              <span className="text-sm font-medium">Tình trạng hàng</span>
              <Segmented value={broken} onValueChange={setBroken}>
                <SegmentedItem value="no">Còn bán được</SegmentedItem>
                <SegmentedItem value="yes">Hàng lỗi</SegmentedItem>
              </Segmented>
            </div>
          )}
          {cashPaid && (
            <div className="field">
              <span className="text-sm font-medium">
                {o.deposit ? 'Hoàn tiền cọc' : 'Hoàn'} {dong(total)} bằng
              </span>
              <Segmented value={by} onValueChange={setBy}>
                <SegmentedItem value="cash" disabled={!canCash}>
                  Tiền mặt
                </SegmentedItem>
                <SegmentedItem value="bank">Chuyển khoản</SegmentedItem>
              </Segmented>
              <span className="text-meta text-muted-foreground">
                {!shift
                  ? 'Chưa mở ca nên không lấy tiền trong két được.'
                  : !canCash
                    ? `Két chỉ có ${dong(till)}, không đủ để hoàn tiền mặt.`
                    : by === 'cash'
                      ? `Trừ vào két ${shift.name.toLowerCase()} của ${shift.staff}.`
                      : 'Két không đổi.'}
              </span>
            </div>
          )}
          <p id="r-note" className="text-sm text-muted-foreground">
            {note}
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" size="lg" onClick={onClose}>
              {ask === 'cancel' ? 'Giữ đơn' : 'Đóng'}
            </Button>
            <Button variant={ask === 'got' ? 'default' : 'destructive'} size="lg" onClick={run}>
              {ACTION[ask]}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
