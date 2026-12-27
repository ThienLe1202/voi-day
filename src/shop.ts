import { type Book, type Item, dayAt, offsetOf } from './data'
import { clock, openShift } from './store'

/** `opening` là tồn đầu kỳ của cả shop, `shop` là phần trong đó nằm ở cửa hàng. */
export type Variant = { id: string; name: string; opening: number; shop: number }
export type Product = {
  id: string
  sku: string
  name: string
  brand: string
  group: Group
  /** danh mục nhỏ trong nhóm hàng, bộ môn và giới tính để lọc ở quầy; sản phẩm tự thêm có thể chưa có */
  category?: string
  sports?: string[]
  gender?: (typeof GENDERS)[number]
  cost: number
  price: number
  min: number
  variants: Variant[]
}
export type Line = { variant: string; qty: number; price: number }
/** `back` là hàng khách hoàn đang trên đường về, `return` là shop đã nhận lại hàng. */
export type Status = 'new' | 'pack' | 'ship' | 'done' | 'back' | 'cancel' | 'return'
/** `due` chỉ có ở đơn trả sau; `fee` là phí kênh bán giữ lại; `itemId` là khoản tiền trong sổ mà đơn này được tính vào.
    `confirmed`, `shipped`, `received` là ngày xác nhận, ngày gửi và ngày khách nhận.
    `refundShift` là ca phải trả lại tiền mặt khi khách hoàn một đơn của ca trước.
    `missing` là các phân loại nhân viên báo không tìm thấy lúc đóng gói. `partOf` là đơn gốc khi khách chỉ trả lại một phần, `swapFor` là đơn cũ mà đơn này đổi cho, `reason` là lý do trả hàng. */
export type Order = {
  id: string
  code: string
  channel: Channel
  customer: string
  place: string
  lines: Line[]
  date: string
  /** giờ thu tiền tại quầy, để in trên hoá đơn */ at?: string
  status: Status
  confirmed?: string
  shipped?: string
  received?: string
  due?: string
  itemId?: string
  customerId?: string
  pay?: Pay
  fee?: number
  shiftId?: string
  /** tiền mặt vào (dương) hoặc ra (âm) két khác với `pay`, khi phần chênh đổi hàng trả bằng cách khác đơn cũ */ swapCash?: number
  /** chủ shop tự bán tại quầy trong ca của nhân viên */ byOwner?: boolean
  refundShift?: string
  missing?: string[]
  partOf?: string
  swapFor?: string
  reason?: string
  /** lời dặn của khách cho bên giao, nhân viên đóng gói cũng thấy */ note?: string
  /** trạng thái ngay trước khi hoàn, để mở lại đơn */ was?: 'ship' | 'done'
  /** đơn trả tiền mặt nhưng hoàn bằng chuyển khoản */ refundBy?: 'bank'
  /** khoản hoàn tiền đã ghi vào sổ */ refundItem?: string
  /** tiền khách đội nhóm đặt cọc lúc lấy hàng, phần còn lại nằm ở khoản `itemId` */ deposit?: Deposit
}
export type Deposit = { amount: number; by: 'cash' | 'bank'; itemId?: string }
/** Số không tìm thấy của một phân loại. `code` là đơn được báo lần gần nhất, `off` là các sàn chủ shop đã tắt phân loại này. */
export type Lost = { qty: number; code: string; off: string[] }
export type Pay = 'cash' | 'bank' | 'later'
export type Customer = { id: string; name: string; phone: string; place: string; kind: 'retail' | 'bulk'; note: string }
export type Supplier = { id: string; name: string; phone: string; supplies: string; terms: number }
/** Đơn nhập: `price` của mỗi dòng là giá nhập. Tiền được ghi ngay khi đặt, hàng vào kho khi nhận. */
export type Purchase = {
  id: string
  code: string
  supplierId: string
  lines: Line[]
  date: string
  expected: string
  status: 'wait' | 'got' | 'cancel'
  got?: string
  itemId?: string
  /** số thực nhận, chỉ có khi nhận thiếu; `lines` luôn là số đã đặt */ received?: Record<string, number>
  /** khoản nhà cung cấp còn nợ vì đã trả tiền mà giao thiếu */ owedId?: string
  note?: string
}
/** Nhập hàng hoặc kiểm kho. Hàng xuất bán không ghi ở đây mà tính từ đơn. */
export type StockMove = {
  id: string
  variant: string
  qty: number
  date: string
  type: 'in' | 'count'
  note: string
  purchaseId?: string
  /** hàng lỗi của đơn hoàn này */ returnOf?: string
}

/** Chuyển hàng giữa kho và cửa hàng: số dương là ra cửa hàng, số âm là về kho. */
export type Transfer = { id: string; variant: string; qty: number; date: string; note: string }

export const GROUPS = ['Giày', 'Áo', 'Quần', 'Phụ kiện'] as const
export type Group = (typeof GROUPS)[number]
export const SPORTS = [
  'Chạy bộ',
  'Đi bộ',
  'Tập gym',
  'Yoga',
  'Đá bóng',
  'Cầu lông',
  'Tennis',
  'Bơi lội',
  'Đi hằng ngày',
]
export const GENDERS = ['Cả hai', 'Nam', 'Nữ'] as const
export const CHANNELS = ['Cửa hàng', 'Web riêng', 'Shopee', 'TikTok Shop'] as const
export type Channel = (typeof CHANNELS)[number]
export const PAY: Record<Pay, string> = { cash: 'Tiền mặt', bank: 'Chuyển khoản', later: 'Trả sau' }
/** Khoản phải thu của câu lạc bộ, công ty mua số lượng. */
export const TEAM = 'Đội nhóm'
/** Đơn đội nhóm phải đặt cọc ít nhất chừng này phần trăm giá trị đơn. */
export const DEPOSIT = 35
export const minDeposit = (total: number) => Math.min(total, Math.ceil((total * DEPOSIT) / 100 / 1000) * 1000)
export const payName = (o: Order) =>
  o.deposit
    ? 'Đặt cọc'
    : o.pay &&
      `${PAY[o.pay]}${o.swapCash ? `, phần chênh ${PAY[o.pay === 'cash' ? 'bank' : 'cash'].toLowerCase()}` : ''}`
export const unitOf = (g: Group) => (g === 'Giày' ? 'đôi' : 'cái')
export const STATUS: Record<
  Status,
  { label: string; badge: 'warning' | 'info' | 'moving' | 'success' | 'default' | 'danger' }
> = {
  new: { label: 'Chờ xác nhận', badge: 'warning' },
  pack: { label: 'Chờ đóng gói', badge: 'info' },
  ship: { label: 'Đang giao', badge: 'moving' },
  done: { label: 'Hoàn tất', badge: 'success' },
  back: { label: 'Đang hoàn về', badge: 'warning' },
  cancel: { label: 'Đã huỷ', badge: 'default' },
  return: { label: 'Đã hoàn hàng', badge: 'danger' },
}
/** Bước kế tiếp của đơn và chữ trên nút. */
export const NEXT: Partial<Record<Status, { to: Status; label: string; did: string }>> = {
  new: { to: 'pack', label: 'Xác nhận đơn', did: 'Đã xác nhận' },
  pack: { to: 'ship', label: 'Giao cho vận chuyển', did: 'Đã giao cho vận chuyển' },
  ship: { to: 'done', label: 'Khách đã nhận', did: 'Đã hoàn tất' },
}
/** Tên dùng cho khách mua tại cửa hàng mà không để lại thông tin. */
export const WALK_IN = 'Khách lẻ'
export const isOut = (s: Status) => s === 'ship' || s === 'done' || s === 'back'
const isHeld = (s: Status) => s === 'new' || s === 'pack'
export const isSale = (o: Order) => o.status !== 'cancel' && o.status !== 'return' && o.status !== 'back'

export const totalOf = (lines: Line[]) => lines.reduce((s, l) => s + l.qty * l.price, 0)
export const countOf = (lines: Line[]) => lines.reduce((s, l) => s + l.qty, 0)
/** Đội nhóm mua số lượng được giảm 10%. */
export const teamPrice = (price: number) => Math.round((price * 0.9) / 1000) * 1000
/** Tiền thực về sau khi kênh bán trừ phí. */
export const netOf = (o: Order) => totalOf(o.lines) - (o.fee ?? 0)

export function findVariant(b: Book, id: string) {
  const product = b.products.find((p) => p.variants.some((v) => v.id === id))!
  return { product, variant: product.variants.find((v) => v.id === id)! }
}

/** `lost` là số ghi trong sổ nhưng nhân viên không tìm thấy, đã trừ khỏi `on` cho tới khi kiểm kho. `on` là tổng tồn, `shop` là phần đang ở cửa hàng, phần còn lại nằm trong kho. */
export type Level = {
  on: number
  lost: number
  shop: number
  held: number
  free: number
  coming: number
  sold7: number
  sold14: number
}
export type Levels = Record<string, Level>
/** Tồn của từng phân loại: trong kho, đang giữ cho đơn chưa gửi, và còn bán được. */
export function levels(b: Book): Levels {
  const all: Levels = {}
  for (const p of b.products)
    for (const v of p.variants)
      all[v.id] = { on: v.opening, lost: 0, shop: v.shop, held: 0, free: 0, coming: 0, sold7: 0, sold14: 0 }
  for (const o of b.purchases)
    if (o.status === 'wait') for (const l of o.lines) if (all[l.variant]) all[l.variant].coming += l.qty
  for (const m of b.moves) if (all[m.variant]) all[m.variant].on += m.qty
  for (const t of b.transfers) if (all[t.variant]) all[t.variant].shop += t.qty
  for (const o of b.orders) {
    const ago = -offsetOf(o.date)
    for (const { variant, qty } of o.lines) {
      const l = all[variant]
      if (!l) continue
      if (isOut(o.status)) {
        l.on -= qty
        if (o.channel === 'Cửa hàng') l.shop -= qty
      }
      if (isHeld(o.status)) l.held += qty
      if (isSale(o) && ago < 7) l.sold7 += qty
      if (isSale(o) && ago < 14) l.sold14 += qty
    }
  }
  for (const [id, l] of Object.entries(all)) {
    l.lost = Math.min(b.lost?.[id]?.qty ?? 0, Math.max(0, l.on))
    l.on -= l.lost
    l.free = l.on - l.held
    l.shop = Math.max(0, Math.min(l.shop, l.on))
  }
  return all
}
export const sumLevels = (p: Product, all: Levels) =>
  p.variants.reduce(
    (s, { id }) => {
      const l = all[id]
      return {
        on: s.on + l.on,
        lost: s.lost + l.lost,
        shop: s.shop + l.shop,
        held: s.held + l.held,
        free: s.free + l.free,
        coming: s.coming + l.coming,
        sold7: s.sold7 + l.sold7,
        sold14: s.sold14 + l.sold14,
      }
    },
    { on: 0, lost: 0, shop: 0, held: 0, free: 0, coming: 0, sold7: 0, sold14: 0 },
  )
/** Số ngày còn bán được theo tốc độ 14 ngày qua; null khi chưa bán được cái nào. */
export const daysLeft = (l: Level) => (l.sold14 ? Math.max(0, Math.floor(l.free / (l.sold14 / 14))) : null)

export type Health = 'out' | 'low' | 'slow' | 'ok'
export const variantHealth = (p: Product, l: Level): Health => (l.free <= 0 ? 'out' : l.free <= p.min ? 'low' : 'ok')
export function productHealth(p: Product, all: Levels): { state: Health; text: string } {
  const states = p.variants.map((v) => variantHealth(p, all[v.id])),
    n = (h: Health) => states.filter((s) => s === h).length,
    t = sumLevels(p, all)
  const part = (k: number) => (k === states.length ? '' : ` ${k} loại`)
  if (n('out')) return { state: 'out', text: `Hết${part(n('out')) || ' hàng'}` }
  if (n('low')) return { state: 'low', text: `Sắp hết${part(n('low'))}` }
  if (t.on >= 20 && (daysLeft(t) ?? 999) > 90) return { state: 'slow', text: 'Bán chậm' }
  return { state: 'ok', text: 'Đủ hàng' }
}
/** Các đơn chưa gửi bị thiếu hàng, kèm số giữ được của từng món thiếu. Đơn đặt trước được giữ hàng trước, đơn sau chỉ còn phần dư. */
export function shortOrders(b: Book, all = levels(b)): Map<string, Record<string, number>> {
  const left: Record<string, number> = {},
    short = new Map<string, Record<string, number>>(),
    turn = (o: Order) => Number(o.code.slice(2))
  for (const o of b.orders
    .filter((x) => isHeld(x.status))
    .sort((x, y) => x.date.localeCompare(y.date) || turn(x) - turn(y)))
    for (const [id, qty] of needs(o.lines)) {
      const have = Math.max(0, left[id] ?? all[id]?.on ?? 0)
      if (have < qty) short.set(o.id, { ...short.get(o.id), [id]: have })
      left[id] = have - qty
    }
  return short
}
/** Số cần nhập thêm để đủ cho các đơn đang chờ, đã trừ hàng đang về. */
export const lackOf = (l: Level) => Math.max(0, -l.free - l.coming)
/** Số nên mang ra cửa hàng: bằng số bán tại quầy 7 ngày qua, ít nhất 1, không lấy vào hàng giữ cho đơn trên mạng. */
export const toBring = (b: Book, l: Level, variant: string) => {
  const sold = b.orders
    .filter((o) => o.channel === 'Cửa hàng' && isSale(o) && offsetOf(o.date) > -7)
    .flatMap((o) => o.lines)
    .reduce((n, x) => n + (x.variant === variant ? x.qty : 0), 0)
  return Math.min(Math.max(1, sold), Math.max(0, l.on - l.shop - l.held))
}
/** Số ngày giao ước tính. Shop gửi từ TP.HCM nên đơn trong thành phố tới nhanh hơn. */
export const transitDays = (place: string) => (/TP\.? ?HCM|Hồ Chí Minh/i.test(place) ? 1 : 3)
/** Ngày của từng mốc. `sure` là ngày đã lưu. Mốc đã qua mà không lưu thì ước tính theo mốc liền trước,
    mốc chưa tới thì dự kiến. Mốc kế tiếp đã qua hẹn thì giữ ngày hẹn cũ, `late` là số ngày trễ. Đơn thiếu hàng chỉ dự kiến được khi mọi món thiếu đang có đơn nhập. */
export type Mark = { date: string; sure: boolean; late?: number } | null
export function timeline(
  b: Book,
  o: Order,
  short = shortOrders(b).get(o.id),
): Record<'new' | 'pack' | 'ship' | 'done', Mark> {
  const today = dayAt(0),
    after = (date: string, days: number) => dayAt(offsetOf(date) + days),
    late = (...dates: string[]) => dates.sort().at(-1)!,
    early = (x: string, y: string) => (x < y ? x : y)
  const at = ['new', 'pack', 'ship', 'done'].indexOf(o.status)
  const mark = (step: number, saved: string | undefined, guess: string | null): Mark =>
    at >= step && saved
      ? { date: saved, sure: true }
      : guess
        ? at >= step
          ? { date: early(guess, today), sure: false }
          : step > 1 && step === at + 1 && guess < today
            ? { date: guess, sure: false, late: -offsetOf(guess) }
            : { date: late(guess, today), sure: false }
        : null
  const pack = mark(1, o.confirmed, o.date)!
  const stock = Object.keys(short ?? {}).map(
    (id) =>
      b.purchases
        .filter((p) => p.status === 'wait' && p.lines.some((l) => l.variant === id))
        .map((p) => p.expected)
        .sort()[0],
  )
  const ship = mark(2, o.shipped, stock.some((d) => !d) ? null : late(after(pack.date, 1), ...stock))
  return {
    new: { date: o.date, sure: true },
    pack,
    ship,
    done: mark(3, o.received, ship && after(ship.late ? today : ship.date, transitDays(o.place))),
  }
}
/** Đơn chờ gửi hoặc đang giao đã qua ngày hẹn, kèm số ngày trễ. */
export function lateOrders(b: Book, short = shortOrders(b)): Map<string, number> {
  const late = new Map<string, number>()
  for (const o of b.orders) {
    const next = o.status === 'pack' ? 'ship' : o.status === 'ship' ? 'done' : null,
      days = next && timeline(b, o, short.get(o.id) ?? {})[next]?.late
    if (days) late.set(o.id, days)
  }
  return late
}
export const NO_PLACE = 'Chưa có địa chỉ'
/** Đơn trên mạng chưa có nơi nhận thì chưa giao cho vận chuyển được. */
export const noPlace = (o: Order) => o.channel !== 'Cửa hàng' && (!o.place.trim() || o.place === NO_PLACE)
/** Sửa nơi nhận của đơn. Khách chưa có địa chỉ thì lưu luôn cho khách. */
export const setPlace = (b: Book, id: string, place: string): Book => {
  const who = b.orders.find((o) => o.id === id)!.customerId
  return {
    ...patchOrder(b, id, { place }),
    customers: b.customers.map((c) => (c.id === who && (!c.place || c.place === NO_PLACE) ? { ...c, place } : c)),
  }
}
/** Lời dặn khi giao, để trống là bỏ. */
export const setNote = (b: Book, id: string, note: string) => patchOrder(b, id, { note: note || undefined })
export const needs = (lines: Line[]) =>
  Object.entries(
    lines.reduce<Record<string, number>>((m, l) => ({ ...m, [l.variant]: (m[l.variant] ?? 0) + l.qty }), {}),
  )

/** Sàn và đơn vị giao hàng trả tiền theo kỳ, nên đơn được cộng vào kỳ đối soát kế tiếp. */
export const SETTLE: Partial<Record<Channel, { name: string; category: string; days: number }>> = {
  Shopee: { name: 'Shopee đối soát tuần', category: 'Shopee', days: 7 },
  'TikTok Shop': { name: 'TikTok Shop đối soát', category: 'TikTok Shop', days: 7 },
  'Web riêng': { name: 'Web riêng, COD và cổng thanh toán', category: 'Web riêng', days: 5 },
}
export const uid = (k: string) => `${k}${Date.now()}${Math.floor(Math.random() * 1e4)}`
const patchOrder = (b: Book, id: string, patch: Partial<Order>): Book => ({
  ...b,
  orders: b.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)),
})
export const addItem = (b: Book, item: Omit<Item, 'id'>, id = uid('u')): Book => ({
  ...b,
  items: [...b.items, { ...item, id }],
})

function bookMoney(b: Book, o: Order): Book {
  const amount = netOf(o),
    id = uid('u'),
    rule = SETTLE[o.channel]
  if (rule) {
    const next = b.items
      .filter((t) => t.settle && !t.done && t.name === rule.name && offsetOf(t.date) >= 0)
      .sort((x, y) => x.date.localeCompare(y.date))[0]
    if (next)
      return patchOrder(
        { ...b, items: b.items.map((t) => (t.id === next.id ? { ...t, amount: t.amount + amount } : t)) },
        o.id,
        { itemId: next.id },
      )
    return patchOrder(
      addItem(
        b,
        {
          kind: 'in',
          name: rule.name,
          category: rule.category,
          amount,
          date: dayAt(rule.days),
          done: false,
          settle: true,
        },
        id,
      ),
      o.id,
      { itemId: id },
    )
  }
  if (o.deposit) {
    const rest = amount - o.deposit.amount,
      paid = uid('c')
    const next = addItem(
      b,
      {
        kind: 'in',
        name: `Đặt cọc đơn ${o.code}, ${o.customer}`,
        category: TEAM,
        amount: o.deposit.amount,
        date: dayAt(0),
        done: true,
      },
      paid,
    )
    return patchOrder(
      rest > 0
        ? addItem(
            next,
            { kind: 'in', name: o.customer, category: TEAM, amount: rest, date: o.due ?? dayAt(14), done: false },
            id,
          )
        : next,
      o.id,
      { itemId: rest > 0 ? id : paid, deposit: { ...o.deposit, itemId: paid } },
    )
  }
  const item =
    o.pay === 'later'
      ? { name: o.customer, category: TEAM, date: o.due ?? dayAt(14), done: false }
      : { name: `Đơn ${o.code}, ${o.customer}`, category: 'Cửa hàng', date: dayAt(0), done: true }
  return patchOrder(addItem(b, { kind: 'in', amount, ...item }, id), o.id, { itemId: id })
}

/** Rút tiền của đơn khỏi sổ: chưa nhận thì trừ khoản chờ, đã nhận rồi thì ghi một khoản hoàn tiền. */
function unbookMoney(b: Book, o: Order): Book {
  const item = b.items.find((t) => t.id === o.itemId),
    net = netOf(o),
    deposit = o.deposit?.amount ?? 0
  const amount = item?.done ? net : deposit,
    left = item && !item.done ? item.amount - (net - deposit) : 0
  const next =
    item && !item.done
      ? {
          ...b,
          items:
            left > 0
              ? b.items.map((t) => (t.id === item.id ? { ...t, amount: left } : t))
              : b.items.filter((t) => t.id !== item.id),
        }
      : b
  if (amount) {
    const refundItem = uid('u')
    return patchOrder(
      addItem(
        next,
        {
          kind: 'out',
          name: `${item?.done ? 'Hoàn tiền' : 'Hoàn cọc'} đơn ${o.code}`,
          category: 'Chi khác',
          amount,
          date: dayAt(0),
          done: true,
          refund: item?.category ?? TEAM,
        },
        refundItem,
      ),
      o.id,
      { refundItem },
    )
  }
  return next
}

/** Chỗ xuất hàng thiếu thì lấy thêm từ chỗ còn lại: đơn online lấy ở cửa hàng, khách tại quầy lấy từ kho. */
function bring(b: Book, o: Order): Book {
  const all = levels(b),
    store = o.channel === 'Cửa hàng'
  const rows = needs(o.lines).flatMap(([variant, qty]): Transfer[] => {
    const l = all[variant],
      lack = qty - (store ? l.shop : l.on - l.shop)
    return lack > 0
      ? [{ id: uid('c'), variant, qty: store ? lack : -lack, date: dayAt(0), note: `Lấy cho đơn ${o.code}` }]
      : []
  })
  return rows.length ? { ...b, transfers: [...rows, ...b.transfers] } : b
}
export const transfer = (b: Book, qty: Record<string, number>, note: string): Book => ({
  ...b,
  transfers: [
    ...Object.entries(qty)
      .filter(([, n]) => n)
      .map(([variant, n]) => ({ id: uid('c'), variant, qty: n, date: dayAt(0), note })),
    ...b.transfers,
  ],
})

/** Tiền mặt của đơn đã vào két: cả đơn trả tiền mặt, hoặc chỉ phần cọc. */
export const cashIn = (o: Order) =>
  o.pay === 'cash' ? totalOf(o.lines) : o.deposit?.by === 'cash' ? o.deposit.amount : 0
/** Đổi trạng thái đơn. Tồn kho tự đổi theo vì được tính từ đơn; tiền được ghi khi hàng rời kho. */
export function setStatus(b: Book, id: string, to: Status): Book {
  const o = b.orders.find((x) => x.id === id)!
  const shift = to === 'return' && cashIn(o) && o.refundBy !== 'bank' ? openShift(b)?.id : undefined
  const next = patchOrder(!isOut(o.status) && isOut(to) ? bring(b, o) : b, id, {
    status: to,
    ...(to === 'pack' && { confirmed: dayAt(0) }),
    ...(to === 'ship' && { shipped: dayAt(0) }),
    ...(to === 'done' && { received: dayAt(0) }),
    ...(shift && shift !== o.shiftId && { refundShift: shift }),
  })
  if (!isOut(o.status) && isOut(to)) return bookMoney(next, o)
  if (isOut(o.status) && !isOut(to)) return unbookMoney(next, o)
  return next
}

const nextCode = (b: Book) => `VD${Math.max(1000, ...b.orders.map((o) => Number(o.code.slice(2)))) + 1}`
export function createOrder(
  b: Book,
  {
    phone,
    ...v
  }: Pick<
    Order,
    'channel' | 'customer' | 'place' | 'lines' | 'due' | 'customerId' | 'pay' | 'deposit' | 'byOwner' | 'note'
  > & { /** số vừa nhập cho khách mới, hoặc khách cũ chưa có số */ phone?: string },
): { book: Book; order: Order } {
  const code = nextCode(b)
  // Khách mới thì lưu luôn vào danh sách khách hàng.
  const known =
    b.customers.find((c) => c.id === v.customerId) ??
    b.customers.find((c) => c.name.toLowerCase() === v.customer.toLowerCase())
  const fresh: Customer | null =
    known || v.customer === WALK_IN
      ? null
      : {
          id: uid('k'),
          name: v.customer,
          phone: phone ?? '',
          place: v.channel === 'Cửa hàng' ? '' : v.place,
          kind: v.pay === 'later' ? 'bulk' : 'retail',
          note: '',
        }
  const order: Order = {
    ...v,
    customerId: known?.id ?? fresh?.id,
    id: uid('o'),
    code,
    date: dayAt(0),
    status: 'pack',
    confirmed: dayAt(0),
    ...(v.channel === 'Cửa hàng' && { at: clock() }),
    shiftId: v.channel === 'Cửa hàng' ? openShift(b)?.id : undefined,
    fee: v.channel === 'Cửa hàng' ? 0 : Math.round((totalOf(v.lines) * b.sync[v.channel].fee) / 100),
  }
  const customers = fresh
    ? [fresh, ...b.customers]
    : known && !known.phone && phone
      ? b.customers.map((c) => (c.id === known.id ? { ...c, phone } : c))
      : b.customers
  const book = { ...b, orders: [order, ...b.orders], customers }
  // Bán tại cửa hàng thì khách trả tiền và cầm hàng về luôn.
  return {
    order,
    book:
      v.channel === 'Cửa hàng' ? patchOrder(setStatus(book, order.id, 'done'), order.id, { shipped: dayAt(0) }) : book,
  }
}

/** Khách báo hoàn một đơn trên mạng. Hàng còn trên đường nên tồn kho chưa đổi. Tiền chưa về thì rút khỏi dự báo ngay,
    tiền đã nhận thì chỉ hoàn khi shop nhận lại hàng. */
export function sendBack(b: Book, id: string, reason: string): Book {
  const o = b.orders.find((x) => x.id === id)!,
    paid = b.items.find((t) => t.id === o.itemId)?.done
  const next = patchOrder(b, id, { status: 'back', was: o.status === 'done' ? 'done' : 'ship', reason })
  return paid ? next : patchOrder(unbookMoney(next, o), id, { itemId: undefined })
}
/** Shop nhận lại hàng hoàn của một đơn trên mạng. Hàng lỗi không cộng lại vào kho. */
export function receiveBack(b: Book, id: string, broken: boolean): Book {
  const o = b.orders.find((x) => x.id === id)!,
    next = setStatus(b, id, 'return')
  return broken ? { ...next, moves: [...brokenMoves(o), ...next.moves] } : next
}
const brokenMoves = (o: Order): StockMove[] =>
  o.lines.map((l) => ({
    id: uid('m'),
    variant: l.variant,
    qty: -l.qty,
    date: dayAt(0),
    type: 'count',
    note: `Hàng lỗi khách trả, đơn ${o.code}`,
    returnOf: o.id,
  }))
/** Đơn huỷ hoặc hoàn nhầm có mở lại được không. Đơn tại quầy đã đổi trả thì hàng và tiền đã qua tay khách nên không mở lại. */
export const canReopen = (o: Order) =>
  o.channel !== 'Cửa hàng' && (o.status === 'cancel' || o.status === 'back' || o.status === 'return')
/** Lùi đúng một bước: đơn huỷ về lại hàng chờ, đang hoàn về thì về như trước khi hoàn, đã hoàn thì về đang hoàn. */
export function reopen(b: Book, id: string): Book {
  const o = b.orders.find((x) => x.id === id)!
  if (o.status === 'cancel') return patchOrder(b, id, { status: o.confirmed ? 'pack' : 'new' })
  if (o.status === 'back') {
    const next = patchOrder(b, id, { status: o.was ?? 'ship', was: undefined, reason: undefined })
    return o.itemId ? next : bookMoney(next, o)
  }
  const paid = b.items.find((t) => t.id === o.itemId)?.done
  return patchOrder(
    {
      ...b,
      items: b.items.filter((t) => t.id !== o.refundItem),
      moves: b.moves.filter((m) => m.returnOf !== id),
    },
    id,
    {
      status: 'back',
      was: o.was ?? (o.received ? 'done' : 'ship'),
      refundItem: undefined,
      itemId: paid && o.refundItem ? o.itemId : undefined,
    },
  )
}

/** Bỏ các dòng không còn gì phải theo dõi. */
const keepLost = (lost: Record<string, Lost>) =>
  Object.fromEntries(Object.entries(lost).filter(([, x]) => x.qty > 0 || x.off.length))
/** Hàng đã tìm thấy hoặc vừa kiểm lại: số báo thiếu về 0. Sàn đã tắt vẫn được nhớ để nhắc bật lại. */
export const clearLost = (b: Book, variants: string[]): Book =>
  b.lost
    ? {
        ...b,
        lost: keepLost(
          Object.fromEntries(Object.entries(b.lost).map(([v, x]) => [v, variants.includes(v) ? { ...x, qty: 0 } : x])),
        ),
        orders: b.orders.map((o) => {
          const missing = o.missing?.filter((v) => !variants.includes(v))
          return o.missing && missing!.length < o.missing.length
            ? { ...o, missing: missing!.length ? missing : undefined }
            : o
        }),
      }
    : b
/** Nhân viên báo không tìm thấy hàng lúc đóng gói, hoặc báo đã tìm thấy khi `missing` để trống. Số ghi ở chỗ vừa tìm bị trừ
    khỏi tồn, nên mọi nơi chỉ còn bán số thật sự thấy được. Cửa hàng còn đủ thì đơn lấy ở đó và không bị coi là thiếu. */
export function setMissing(b: Book, id: string, missing: string[] = []): Book {
  const o = b.orders.find((x) => x.id === id)!
  if (!missing.length) return patchOrder(clearLost(b, o.missing ?? []), id, { missing: undefined })
  const all = levels(b),
    lost = { ...b.lost }
  for (const [v, qty] of needs(o.lines).filter(([v]) => missing.includes(v))) {
    const l = all[v],
      depot = l.on - l.shop
    lost[v] = { qty: l.lost + (depot >= qty ? depot : l.on), code: o.code, off: lost[v]?.off ?? [] }
  }
  const next = { ...b, lost },
    short = shortOrders(next).get(id) ?? {},
    still = missing.filter((v) => v in short)
  return patchOrder(next, id, { missing: still.length ? still : undefined })
}

/** Khách mang hàng mua tại cửa hàng tới trả. `back` là số trả lại của từng phân loại. Trả một phần thì phần đó tách thành
    một đơn hoàn riêng, đơn gốc giữ các món còn lại. Hàng lỗi không cộng vào cửa hàng. */
export function takeBack(
  b: Book,
  id: string,
  back: Record<string, number>,
  reason: string,
  broken: boolean,
  refundBy?: 'bank',
): Book {
  const o = b.orders.find((x) => x.id === id)!,
    lines = o.lines.map((l) => ({ ...l, qty: Math.min(l.qty, back[l.variant] ?? 0) })).filter((l) => l.qty)
  const kept = o.lines
    .map((l) => ({ ...l, qty: l.qty - (lines.find((x) => x.variant === l.variant)?.qty ?? 0) }))
    .filter((l) => l.qty)
  const part: Order = {
    ...o,
    id: uid('o'),
    code: nextCode(b),
    lines,
    partOf: o.code,
    reason,
    refundBy,
    swapCash: undefined,
  }
  const next = kept.length
    ? setStatus(
        { ...b, orders: [part, ...b.orders.map((x) => (x.id === id ? { ...x, lines: kept } : x))] },
        part.id,
        'return',
      )
    : setStatus(patchOrder(b, id, { reason, refundBy }), id, 'return')
  if (!broken) return next
  const note = `Hàng lỗi khách trả, đơn ${o.code}`
  return {
    ...transfer(next, Object.fromEntries(lines.map((l) => [l.variant, -l.qty])), note),
    moves: [
      ...lines.map((l) => ({
        id: uid('m'),
        variant: l.variant,
        qty: -l.qty,
        date: dayAt(0),
        type: 'count' as const,
        note,
      })),
      ...next.moves,
    ],
  }
}
/** Đổi hàng: nhận lại món cũ rồi bán món mới, giữ cách trả của đơn cũ. `by` là cách trả riêng cho phần chênh. */
export function swap(
  b: Book,
  id: string,
  back: Record<string, number>,
  lines: Line[],
  reason: string,
  broken: boolean,
  by?: 'cash' | 'bank',
): { book: Book; order: Order } {
  const o = b.orders.find((x) => x.id === id)!
  const made = createOrder(takeBack(b, id, back, reason, broken), {
    channel: 'Cửa hàng',
    customer: o.customer,
    customerId: o.customerId,
    place: o.place,
    pay: o.pay,
    lines,
  })
  const more = totalOf(lines) - totalOf(o.lines.map((l) => ({ ...l, qty: Math.min(l.qty, back[l.variant] ?? 0) }))),
    swapCash = more && by && by !== o.pay ? (by === 'cash' ? more : -more) : undefined
  return { order: made.order, book: patchOrder(made.book, made.order.id, { swapFor: o.code, swapCash }) }
}

/** `supplier` là nhà cung cấp có sẵn hoặc tên một nhà cung cấp mới. */
export type Receipt = {
  supplier: string | { name: string }
  lines: Line[]
  paid: boolean
  due: string
  arrived: boolean
  expected: string
  note?: string
}
export function purchase(b: Book, r: Receipt): { book: Book; purchase: Purchase } {
  const fresh: Supplier | null =
    typeof r.supplier === 'string' ? null : { id: uid('n'), name: r.supplier.name, phone: '', supplies: '', terms: 14 }
  const supplier = fresh ?? b.suppliers.find((x) => x.id === r.supplier)!,
    amount = totalOf(r.lines),
    itemId = uid('u')
  const code = `NH${Math.max(100, ...b.purchases.map((o) => Number(o.code.slice(2)))) + 1}`
  const made: Purchase = {
    id: uid('g'),
    code,
    supplierId: supplier.id,
    lines: r.lines,
    date: dayAt(0),
    expected: r.arrived ? dayAt(0) : r.expected,
    status: 'wait',
    itemId: amount ? itemId : undefined,
    ...(r.note && { note: r.note }),
  }
  let next: Book = { ...b, suppliers: fresh ? [...b.suppliers, fresh] : b.suppliers, purchases: [made, ...b.purchases] }
  if (amount)
    next = addItem(
      next,
      {
        kind: 'out',
        name: `${supplier.name}, đơn ${code}`,
        category: 'Nhập hàng',
        amount,
        date: r.paid ? dayAt(0) : r.due,
        done: r.paid,
        supplierId: supplier.id,
      },
      itemId,
    )
  return { purchase: made, book: r.arrived ? receivePurchase(next, made.id) : next }
}
/** Các dòng đã thật sự vào kho của một đơn nhập. */
export const receivedLines = (o: Purchase): Line[] =>
  (o.received ? o.lines.map((l) => ({ ...l, qty: o.received![l.variant] ?? l.qty })) : o.lines).filter((l) => l.qty > 0)
/** Nhận hàng vào kho. `actual` là số thực nhận. Phần thiếu trừ vào khoản còn phải trả; nếu đã trả tiền rồi thì thành khoản nhà cung cấp còn nợ. */
export function receivePurchase(b: Book, id: string, actual: Record<string, number> = {}): Book {
  const o = b.purchases.find((x) => x.id === id)!,
    all = levels(b)
  const received = Object.fromEntries(o.lines.map((l) => [l.variant, Math.min(l.qty, actual[l.variant] ?? l.qty)])),
    part = o.lines.some((l) => received[l.variant] < l.qty)
  const lines = receivedLines({ ...o, received }),
    less = totalOf(o.lines) - totalOf(lines)
  const owed = less > 0 && b.items.find((t) => t.id === o.itemId)?.done ? uid('u') : undefined
  const next: Book = {
    ...b,
    purchases: b.purchases.map((x) =>
      x.id === id
        ? { ...x, status: 'got' as const, got: dayAt(0), ...(part && { received }), ...(owed && { owedId: owed }) }
        : x,
    ),
    moves: [
      ...lines.map((l) => ({
        id: uid('m'),
        variant: l.variant,
        qty: l.qty,
        date: dayAt(0),
        type: 'in' as const,
        note: `Đơn nhập ${o.code}`,
        purchaseId: id,
      })),
      ...b.moves,
    ],
    // Hàng vừa về thì gỡ báo không tìm thấy của đúng các món đó.
    orders: b.orders.map((x) => {
      const missing = x.missing?.filter((v) => !lines.some((l) => l.variant === v))
      return x.missing && missing?.length !== x.missing.length
        ? { ...x, missing: missing?.length ? missing : undefined }
        : x
    }),
    items: b.items.map((t) => (t.id === o.itemId && !t.done ? { ...t, amount: Math.max(0, t.amount - less) } : t)),
    // Giá vốn bình quân giữa hàng đang có và lô mới.
    products: b.products.map((p) => {
      const mine = lines.filter((l) => p.variants.some((v) => v.id === l.variant)),
        count = countOf(mine),
        had = Math.max(0, sumLevels(p, all).on)
      return totalOf(mine) ? { ...p, cost: Math.round((p.cost * had + totalOf(mine)) / (had + count)) } : p
    }),
  }
  return owed
    ? addItem(
        next,
        {
          kind: 'in',
          name: `${b.suppliers.find((x) => x.id === o.supplierId)!.name} nợ hàng thiếu, đơn ${o.code}`,
          category: 'Thu khác',
          amount: less,
          date: dayAt(14),
          done: false,
          supplierId: o.supplierId,
        },
        owed,
      )
    : next
}
export function cancelPurchase(b: Book, id: string): Book {
  const o = b.purchases.find((x) => x.id === id)!,
    item = b.items.find((t) => t.id === o.itemId)
  const next: Book = {
    ...b,
    purchases: b.purchases.map((x) => (x.id === id ? { ...x, status: 'cancel' as const } : x)),
  }
  if (!item) return next
  if (item.done)
    return addItem(next, {
      kind: 'in',
      name: `Hoàn tiền đơn nhập ${o.code}`,
      category: 'Thu khác',
      amount: item.amount,
      date: dayAt(0),
      done: true,
    })
  return { ...next, items: next.items.filter((t) => t.id !== item.id) }
}
export function recount(b: Book, actual: Record<string, number>): Book {
  const all = levels(b)
  const rows = Object.entries(actual)
    .filter(([id, n]) => n !== all[id].on + all[id].lost)
    .map(([variant, n]) => ({
      id: uid('m'),
      variant,
      qty: n - all[variant].on - all[variant].lost,
      date: dayAt(0),
      type: 'count' as const,
      note: 'Kiểm kho',
    }))
  return clearLost({ ...b, moves: [...rows, ...b.moves] }, Object.keys(actual))
}

/** Lịch sử kho của một sản phẩm, mới nhất trước. */
export function movesOf(b: Book, p: Product) {
  const names = Object.fromEntries(p.variants.map((v) => [v.id, v.name]))
  return [
    ...b.moves
      .filter((m) => names[m.variant])
      .map((m) => ({
        id: m.id,
        date: m.date,
        qty: m.qty,
        name: names[m.variant],
        note: m.note,
        orderId: m.purchaseId ?? '',
      })),
    ...b.transfers
      .filter((t) => names[t.variant])
      .map((t) => ({
        id: t.id,
        date: t.date,
        qty: t.qty,
        name: `${names[t.variant]}, ${t.qty > 0 ? 'ra cửa hàng' : 'về kho'}`,
        note: t.note,
        orderId: '',
      })),
    ...b.orders
      .filter((o) => isOut(o.status))
      .flatMap((o) =>
        o.lines
          .filter((l) => names[l.variant])
          .map((l, i) => ({
            id: `${o.id}-${i}`,
            date: o.shipped ?? o.date,
            qty: -l.qty,
            name: names[l.variant],
            note: `Đơn ${o.code}`,
            orderId: o.id,
          })),
      ),
  ].sort((x, y) => y.date.localeCompare(x.date))
}

export type CustomerStat = {
  customer: Customer
  orders: Order[]
  count: number
  spent: number
  last: string
  returned: number
  debt: number
  late: number
  /** ngày hẹn trả sớm nhất trong các khoản còn nợ, trống nếu không nợ */ due: string
}
/** Số liệu mua hàng của từng khách, khách chi nhiều nhất trước. */
export function customerStats(b: Book): CustomerStat[] {
  const byId = Object.groupBy(
    b.orders.filter((o) => o.customerId),
    (o) => o.customerId!,
  )
  const debts = b.items.filter((t) => !t.done && t.kind === 'in' && t.category === TEAM)
  return b.customers
    .map((customer) => {
      const orders = byId[customer.id] ?? [],
        good = orders.filter(isSale),
        owed = debts.filter((t) => t.name === customer.name)
      return {
        customer,
        orders,
        count: good.length,
        spent: good.reduce((s, o) => s + totalOf(o.lines), 0),
        last: orders.reduce((d, o) => (o.date > d ? o.date : d), ''),
        returned: orders.length - good.length,
        debt: owed.reduce((s, t) => s + t.amount, 0),
        late: owed.filter((t) => offsetOf(t.date) < 0).reduce((s, t) => s + t.amount, 0),
        due: owed.reduce((d, t) => (!d || t.date < d ? t.date : d), ''),
      }
    })
    .sort((x, y) => y.spent - x.spent)
}
