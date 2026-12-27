import type { Customer, Order, Product, Purchase, Lost, StockMove, Supplier, Transfer } from './shop'
import type { MarketListing, Online, Sync, WebListing } from './channels'
import type { Shift } from './store'

export type Kind = 'in' | 'out'
export type Source = 'cash' | 'bank'
export type Item = {
  id: string
  kind: Kind
  name: string
  amount: number
  category: string
  date: string
  done: boolean
  reminded?: string
  pinned?: boolean
  /** kỳ đối soát ghép từ các đơn hàng */ settle?: boolean
  supplierId?: string
  /** tiền mặt hay ngân hàng, trống khi chưa ghi hoặc khi đọc được từ đơn */ source?: Source
  /** khoản bán hàng dự kiến: ngày đầu kỳ, kỳ kết thúc ở `date` */ from?: string
  /** khoản hoàn tiền cho khách: danh mục của khoản thu ban đầu */ refund?: string
}
export type Book = {
  /** ngày mà mọi ngày trong sổ đang tính theo, xem `toToday` */ day: string
  items: Item[]
  opening: number
  products: Product[]
  orders: Order[]
  moves: StockMove[]
  customers: Customer[]
  suppliers: Supplier[]
  purchases: Purchase[]
  transfers: Transfer[]
  shifts: Shift[]
  /** sản phẩm đăng trên web của shop */ listings: WebListing[]
  /** tin đăng đọc về từ Shopee và TikTok Shop */ market: MarketListing[]
  sync: Record<Online, Sync>
  /** hàng nhân viên không tìm thấy lúc đóng gói, theo phân loại */ lost?: Record<string, Lost>
}
export type Move = { id: string; offset: number }
export type Fix = Move & { title: string; reason: string; low: number }

export const SAFE = 40e6
export const DAYS = 30
export const CATEGORIES: Record<Kind, string[]> = {
  in: ['Cửa hàng', 'Web riêng', 'Shopee', 'TikTok Shop', 'Đội nhóm', 'Thu khác'],
  out: ['Nhập hàng', 'Lương', 'Quảng cáo', 'Mặt bằng & vận hành', 'Thuế & phí', 'Chi khác'],
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Ngày cách hôm nay `offset` ngày, dạng YYYY-MM-DD theo giờ địa phương. */
export const dayAt = (offset: number) => {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
/** Giờ bắt đầu của ca đang mở. Mở web trước giờ đó, ví dụ lúc 2 giờ sáng, thì lấy nửa tiếng trước cho ca không mở ở giờ chưa tới. */
export function startedBy(from: string) {
  const d = new Date(),
    now = d.getHours() * 60 + d.getMinutes(),
    at = Math.max(0, now - 30)
  return from <= `${pad(Math.floor(now / 60))}:${pad(now % 60)}` ? from : `${pad(Math.floor(at / 60))}:${pad(at % 60)}`
}
export const offsetOf = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date()
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5)
}
/** Dời mọi ngày trong sổ theo hôm nay, để mở lại web sau vài ngày dữ liệu mẫu vẫn như vừa tạo. Việc người xem đã làm được giữ nguyên.
    Sổ lưu từ bản cũ chưa có `day` thì lấy ngày của đơn mới nhất. */
export function toToday(b: Book): Book {
  const day = b.day ?? b.orders.reduce((d, o) => (o.date > d ? o.date : d), ''),
    gap = day ? -offsetOf(day) : 0
  if (!gap) return b.day ? b : { ...b, day: dayAt(0) }
  const next: Book = JSON.parse(JSON.stringify({ ...b, day }), (_, v) =>
    typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? dayAt(offsetOf(v) + gap) : v,
  )
  const later = (iso: string) => new Date(Date.parse(iso) + gap * 864e5).toISOString()
  return {
    ...next,
    // Ca đang mở không thể bắt đầu ở giờ chưa tới.
    shifts: next.shifts.map((s) => (s.to ? s : { ...s, from: startedBy(s.from) })),
    sync: Object.fromEntries(Object.entries(next.sync).map(([c, s]) => [c, { ...s, at: later(s.at) }])) as Book['sync'],
  }
}
export const shortDate = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`
export const millions = (n: number) => `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`
export const dong = (n: number) => `${n.toLocaleString('vi-VN')}\u00a0₫`
export const sum = (items: Item[]) => items.reduce((s, t) => s + t.amount, 0)
/** Tiền đã bán được mà sàn, cổng thanh toán hay bên giao hàng còn giữ. Không gồm tiền bán dự kiến và nợ của đội nhóm. */
export const heldItems = (b: Book) => b.items.filter((t) => t.settle && !t.done).sort(byDate)
/** Khoản nợ thật: hàng đã giao hoặc đã nhận mà tiền chưa chuyển. Tiền bán dự kiến (`from`) chưa phải công nợ. */
export const isDebt = (t: Item) => !t.done && !t.from
/** Từ mức này một khoản phải trả được coi là lớn, bằng nửa mức an toàn của quỹ. */
const BIG = SAFE / 2
/** Khoản phải trả lớn gần nhất nằm sau mốc 7 ngày của `dueSoon`, trong tầm dự báo. Cùng ngày thì lấy khoản to hơn. */
export const nextBig = (items: Item[]) =>
  items
    .filter((t) => offsetOf(t.date) > 7 && offsetOf(t.date) <= DAYS && t.amount >= BIG)
    .sort((a, b) => byDate(a, b) || b.amount - a.amount)[0]
/** Các khoản phải trả đến hạn từ hôm nay tới 7 ngày nữa, không gồm khoản đã quá hạn. */
export const dueSoon = (items: Item[]) => items.filter((t) => offsetOf(t.date) >= 0 && offsetOf(t.date) <= 7)
export const byDate = (a: Item, b: Item) => a.date.localeCompare(b.date)

const signed = (t: Item) => (t.kind === 'in' ? t.amount : -t.amount)

export const balance = (b: Book) => b.opening + b.items.filter((t) => t.done).reduce((s, t) => s + signed(t), 0)

/** Quỹ cuối mỗi ngày trong `days` ngày đã qua, phần tử cuối là hôm nay. */
export const history = (b: Book, days: number) =>
  Array.from(
    { length: days + 1 },
    (_, i) => balance(b) - net(b.items.filter((t) => t.done && offsetOf(t.date) > i - days)),
  )

/** Khoản chi quá hạn vẫn phải trả nên tính vào hôm nay; khoản thu quá hạn không chắc chắn nên trả về -1. */
export const slotOf = (t: Item) => {
  const o = offsetOf(t.date)
  return o < 0 ? (t.kind === 'out' ? 0 : -1) : o
}
export const inForecast = (items: Item[]) => items.filter((t) => !t.done && slotOf(t) >= 0 && slotOf(t) <= DAYS)
export const moveItem = (b: Book, m: Move): Book => ({
  ...b,
  items: b.items.map((t) => (t.id === m.id ? { ...t, date: dayAt(m.offset) } : t)),
})

/** Danh mục tiền bán hàng, có thể đặt khoản dự kiến. */
export const SALES = ['Cửa hàng', 'Web riêng', 'Shopee', 'TikTok Shop']
const isPlan = (t: Item) => !!t.from && !t.done
const nextDay = (date: string) => dayAt(offsetOf(date) + 1)
/** Kỳ của khoản dự kiến mới bắt đầu ngay sau khoản cùng kênh gần nhất trước nó, sớm nhất là hôm nay. */
export function planStart(items: Item[], t: Pick<Item, 'category' | 'date'>) {
  const before =
    items
      .filter((x) => !x.done && x.category === t.category && (x.settle || x.from) && x.date < t.date)
      .map((x) => nextDay(x.date))
      .sort()
      .at(-1) ?? ''
  return before > dayAt(0) ? before : dayAt(0)
}
/** Tiền bán thật của từng khoản dự kiến: tiền đã thu và kỳ đối soát cùng kênh rơi vào kỳ đó, trừ tiền đã hoàn khách. */
export function planProgress(items: Item[]): Map<string, { from: string; sold: number; left: number }> {
  const result = new Map<string, { from: string; sold: number; left: number }>(),
    last: Record<string, string> = {}
  for (const p of items.filter(isPlan).sort(byDate)) {
    const after = last[p.category] ? nextDay(last[p.category]) : '',
      from = after > p.from! ? after : p.from!,
      within = (t: Item) => t.date >= from && t.date <= p.date
    const sold = Math.max(
      0,
      sum(
        items.filter(
          (t) => t.kind === 'in' && t.category === p.category && !isPlan(t) && (t.done || t.settle) && within(t),
        ),
      ) - sum(items.filter((t) => t.refund === p.category && within(t))),
    )
    result.set(p.id, { from, sold, left: Math.max(0, p.amount - sold) })
    last[p.category] = p.date
  }
  return result
}
/** Sổ để xem: khoản dự kiến chỉ còn phần chưa bán được, bán đủ rồi thì không hiện nữa. */
export function withActual(b: Book): Book {
  const plans = planProgress(b.items)
  return plans.size
    ? {
        ...b,
        items: b.items.flatMap((t) => {
          const p = plans.get(t.id)
          return !p ? [t] : p.left ? [{ ...t, amount: p.left }] : []
        }),
      }
    : b
}
/** Gắn kỳ cho các khoản dự kiến chưa có. Phần đã bán trong kỳ được cộng thêm để số còn lại không đổi. */
export function setPlans(b: Book): Book {
  let items = b.items
  for (const t of b.items
    .filter((x) => !x.done && !x.from && SALES.includes(x.category) && x.name.includes('dự kiến'))
    .sort(byDate)) {
    const from = planStart(items, t),
      sold = planProgress(items.map((x) => (x.id === t.id ? { ...x, from } : x))).get(t.id)!.sold
    items = items.map((x) => (x.id === t.id ? { ...x, from, amount: x.amount + sold } : x))
  }
  return items === b.items ? b : { ...b, items }
}

/** Số dư cuối mỗi ngày, từ hôm nay tới ngày thứ 30. */
export function forecast(b: Book) {
  const change: number[] = Array(DAYS + 1).fill(0)
  inForecast(b.items).forEach((t) => {
    change[slotOf(t)] += signed(t)
  })
  let s = balance(b)
  return change.map((v) => (s += v))
}
export const lowestDay = (curve: number[]) => curve.indexOf(Math.min(...curve))

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
export const dayLabel = (date: string) => {
  const o = offsetOf(date),
    [y, m, d] = date.split('-').map(Number)
  return `${o === 0 ? 'Hôm nay' : o === -1 ? 'Hôm qua' : WEEKDAYS[new Date(y, m - 1, d).getDay()]}, ${shortDate(date)}`
}
/** Số tiền có dấu của một nhóm: dương là tiền vào nhiều hơn tiền ra. */
export const net = (items: Item[]) => items.reduce((s, t) => s + signed(t), 0)
export const signedDong = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${dong(Math.abs(n))}`
export const signedMillions = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${millions(Math.abs(n))}`

/** Bốn mức tuổi nợ, tính theo số ngày quá hạn. */
export const AGES = ['Chưa đến hạn', '1–7 ngày', '8–30 ngày', 'Trên 30 ngày']
export const ageOf = (t: Item) => {
  const late = -offsetOf(t.date)
  return late <= 0 ? 0 : late <= 7 ? 1 : late <= 30 ? 2 : 3
}

/** Tối đa hai cách đưa quỹ về an toàn: hẹn lại khoản thu quá hạn lớn nhất, hoặc dời khoản chi lớn. */
export function suggestFixes(b: Book): Fix[] {
  const curve = forecast(b),
    low = lowestDay(curve)
  if (curve[low] >= SAFE) return []
  const lowAfter = (m: Move) => Math.min(...forecast(moveItem(b, m)))
  const fixes: Fix[] = b.items
    .filter((t) => isDebt(t) && t.kind === 'in' && offsetOf(t.date) < 0)
    .sort((x, y) => y.amount - x.amount)
    .slice(0, 1)
    .map((t) => {
      const m = { id: t.id, offset: Math.max(1, Math.min(low - 2, 7)) }
      return {
        ...m,
        title: `Hẹn ${t.name} trả ngày ${shortDate(dayAt(m.offset))}`,
        reason: `${millions(t.amount)}, đang quá hạn ${-offsetOf(t.date)} ngày`,
        low: lowAfter(m),
      }
    })
  const movable = inForecast(b.items)
    .filter((t) => t.kind === 'out' && slotOf(t) <= low && !['Lương', 'Thuế & phí'].includes(t.category))
    .sort((x, y) => y.amount - x.amount)
  search: for (const t of movable)
    for (let offset = low + 1; offset <= DAYS; offset++) {
      const m = { id: t.id, offset },
        l = lowAfter(m)
      if (l < SAFE) continue
      fixes.push({
        ...m,
        title: `Xin dời ${t.name} sang ${shortDate(dayAt(offset))}`,
        reason: `${millions(t.amount)}, lùi ${offset - slotOf(t)} ngày`,
        low: l,
      })
      break search
    }
  return fixes.slice(0, 2)
}
