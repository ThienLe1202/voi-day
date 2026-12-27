import { type Book, dayAt, offsetOf } from './data'
import { type Order, addItem, cashIn, isSale, totalOf, uid } from './shop'

/** Ca bán tại cửa hàng. Ca chưa có `to` là ca đang mở. `float` là tiền lẻ đầu ca, `kept` là tiền để lại cho ca sau. */
export type Shift = {
  id: string
  date: string
  name: string
  staff: string
  from: string
  to?: string
  float: number
  counted?: number
  kept?: number
  note?: string
  /** chủ shop đã xem phần lệch két của ca này */ seen?: boolean
  /** số bán chụp lại lúc chốt ca, khách hoàn hàng sau đó không làm đổi */ sold?: ShiftTotals
}
export type ShiftTotals = {
  count: number
  cashCount: number
  cash: number
  bank: number
  later: number
  refund: number
  /** tiền mặt vẫn trong két vì đơn được hoàn bằng chuyển khoản */ stay?: number
  /** tiền mặt vào hoặc ra két do phần chênh đổi hàng trả khác cách của đơn cũ */ swap?: number
}
export const STAFF = ['Hà', 'Minh', 'Phúc']

export const openShift = (b: Book) => b.shifts.find((s) => !s.to)
export function shiftTotals(all: Order[], id: string): ShiftTotals {
  const orders = all.filter((o) => o.shiftId === id && isSale(o)),
    total = (list: Order[]) => list.reduce((n, o) => n + totalOf(o.lines), 0),
    cash = (list: Order[]) => list.reduce((n, o) => n + cashIn(o), 0),
    by = (pay: string) => orders.filter((o) => o.pay === pay),
    bankDeposit = orders.reduce((n, o) => n + (o.deposit?.by === 'bank' ? o.deposit.amount : 0), 0),
    deposits = orders.reduce((n, o) => n + (o.deposit?.amount ?? 0), 0)
  return {
    count: orders.length,
    cashCount: orders.filter(cashIn).length,
    cash: cash(orders),
    bank: total(by('bank')) + bankDeposit,
    later: total(by('later')) - deposits,
    stay: cash(all.filter((o) => o.shiftId === id && o.refundBy === 'bank' && o.status === 'return')),
    // Két đã đổi lúc đổi hàng, nên vẫn tính cả khi đơn được hoàn sau đó.
    swap: all.reduce((n, o) => n + (o.shiftId === id ? (o.swapCash ?? 0) : 0), 0),
    refund: cash(all.filter((o) => o.refundShift === id && o.status === 'return')),
  }
}
/** Tiền trong két đúng ra phải có, tính từ tiền lẻ đầu ca và các đơn trả tiền mặt. */
export function shiftStats(b: Book, s: Shift) {
  const t = s.sold ?? shiftTotals(b.orders, s.id)
  return {
    ...t,
    revenue: t.cash + t.bank + t.later,
    expected: s.float + t.cash + (t.stay ?? 0) + (t.swap ?? 0) - t.refund,
  }
}
/** Tiền đếm được trừ tiền trên sổ của một ca đã chốt. */
export const gapOf = (b: Book, s: Shift) => (s.counted ?? 0) - shiftStats(b, s).expected
/** Các ca lệch két trong 7 ngày qua mà chủ shop chưa xem. */
export const newGaps = (b: Book) => b.shifts.filter((s) => s.to && !s.seen && offsetOf(s.date) > -7 && gapOf(b, s))
export const seeGap = (b: Book, id: string): Book => ({
  ...b,
  shifts: b.shifts.map((s) => (s.id === id ? { ...s, seen: true } : s)),
})
export const clock = () => new Date().toTimeString().slice(0, 5)
export const shiftName = () => (new Date().getHours() < 15 ? 'Ca sáng' : 'Ca chiều')
export const startShift = (b: Book, v: Pick<Shift, 'name' | 'staff' | 'float'>): Book => ({
  ...b,
  shifts: [{ ...v, id: uid('ca'), date: dayAt(0), from: clock() }, ...b.shifts],
})
/** Chốt ca. Tiền đếm được lệch với sổ thì ghi thêm một khoản để quỹ khớp với thực tế. */
export function closeShift(b: Book, id: string, v: { counted: number; kept: number; note: string }): Book {
  const s = b.shifts.find((x) => x.id === id)!,
    diff = v.counted - shiftStats(b, s).expected
  const next = {
    ...b,
    shifts: b.shifts.map((x) => (x.id === id ? { ...x, ...v, to: clock(), sold: shiftTotals(b.orders, id) } : x)),
  }
  return diff
    ? addItem(next, {
        kind: diff > 0 ? 'in' : 'out',
        name: `Lệch két ${s.name.toLowerCase()}`,
        category: diff > 0 ? 'Thu khác' : 'Chi khác',
        amount: Math.abs(diff),
        date: dayAt(0),
        done: true,
        source: 'cash',
      })
    : next
}
