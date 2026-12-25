import { ONLINE } from './channels'
import type { Book, Item, Source } from './data'
import { type Order, isOut, netOf } from './shop'

export const SOURCE: Record<Source, string> = { cash: 'Tiền mặt', bank: 'Ngân hàng' }
export type Split = Record<Source, number>

/** Khoản chi trong dữ liệu mẫu thường trả ngay bằng tiền mặt, các khoản mẫu còn lại trả qua ngân hàng. */
const SMALL = ['Phí giao hàng hoả tốc', 'Tem nhãn, túi giấy']
/** Ghi nguồn tiền cho khoản mẫu và khoản lệch két. Khoản chủ shop tự thêm mà chưa ghi thì để trống, không đoán. */
export const withSources = (b: Book): Book => ({
  ...b,
  items: b.items.map((t) => {
    if (t.source) return t
    if (t.name.startsWith('Lệch két')) return { ...t, source: 'cash' }
    if (/^d\d+$/.test(t.id)) return { ...t, source: SMALL.includes(t.name) ? 'cash' : 'bank' }
    // Đội nhóm trong dữ liệu mẫu đã trả hết nợ.
    if (/^t-?\d+$/.test(t.id) && t.done) return { ...t, source: 'bank' }
    return t
  }),
})

const refundSource = (o: Order): Source =>
  o.channel !== 'Cửa hàng' || o.refundBy === 'bank' || (o.deposit?.by ?? o.pay) !== 'cash' ? 'bank' : 'cash'

/** Tiền của mỗi khoản nằm ở đâu: lấy từ cách khách trả trong đơn, không có đơn thì lấy nguồn đã ghi. Không rõ thì trả về undefined. */
export function sourcesOf(b: Book): (t: Item) => Split | undefined {
  const byItem = new Map<string, Order[]>(),
    fixed = new Map<string, Source>()
  for (const o of b.orders) {
    if (o.itemId) byItem.set(o.itemId, [...(byItem.get(o.itemId) ?? []), o])
    if (o.deposit?.itemId) fixed.set(o.deposit.itemId, o.deposit.by)
    if (o.refundItem) fixed.set(o.refundItem, refundSource(o))
  }
  return (t) => {
    const one =
      fixed.get(t.id) ?? t.source ?? ((ONLINE as string[]).includes(t.category) && t.kind === 'in' ? 'bank' : undefined)
    if (one) return one === 'cash' ? { cash: t.amount, bank: 0 } : { cash: 0, bank: t.amount }
    const orders = (byItem.get(t.id) ?? []).filter(
      // Đơn đã hoàn sau khi thu tiền vẫn nằm trong số tiền của khoản, phần hoàn là một khoản riêng.
      (o) => (o.pay === 'cash' || o.pay === 'bank') && (isOut(o.status) || o.refundItem),
    )
    if (!orders.length) return undefined
    const cash = Math.min(
      t.amount,
      orders.filter((o) => o.pay === 'cash').reduce((n, o) => n + netOf(o), 0),
    )
    return { cash, bank: t.amount - cash }
  }
}
export const sourceText = (s?: Split) =>
  !s ? 'Chưa ghi nguồn tiền' : s.cash && s.bank ? 'Tiền mặt, ngân hàng' : s.cash ? SOURCE.cash : SOURCE.bank
