import type { Book } from './data'
import {
  type Channel,
  type Level,
  type Lost,
  type Levels,
  type Order,
  type Product,
  findVariant,
  isSale,
  levels,
  totalOf,
} from './shop'

export type Online = Exclude<Channel, 'Cửa hàng'>
export type Market = Exclude<Online, 'Web riêng'>
export const ONLINE: Online[] = ['Web riêng', 'Shopee', 'TikTok Shop']
export const MARKETS: Market[] = ['Shopee', 'TikTok Shop']
/** Trang quản lý của sàn, nơi đăng và sửa tin bán. */
export const SELLER_URL: Record<Market, string> = {
  Shopee: 'https://banhang.shopee.vn/',
  'TikTok Shop': 'https://seller-vn.tiktok.com/',
}

/** Trang bán trên web của shop, soạn ngay trong Vơi Đầy. `id` trùng với id sản phẩm trong kho.
    Mỗi ảnh là một ảnh tải lên (data URL) hoặc ảnh minh hoạ theo màu, dạng `art:Đen`. */
export type WebListing = {
  id: string
  state: 'draft' | 'live' | 'hidden'
  title: string
  text: string
  price: number
  photos: string[]
  /** màu trong từng ảnh, cùng thứ tự với `photos`; rỗng là ảnh dùng chung. Thiếu thì ảnh minh hoạ tự lấy màu của nó. */
  photoColors?: string[]
  variants: string[]
  date: string
}
/** Tin đăng trên sàn. Vơi Đầy chỉ đọc về và nối với sản phẩm trong kho, không sửa nội dung. */
export type MarketListing = {
  id: string
  channel: Market
  title: string
  price: number
  state: 'live' | 'review' | 'hidden'
  productId?: string
}
/** `pushed` là số tồn kênh đang hiện cho khách; `buffer` là số giữ lại mỗi phân loại để tránh bán lố; `fee` tính theo phần trăm. */
export type Sync = { at: string; auto: boolean; buffer: number; fee: number; pushed: Record<string, number> }

/** Các phân loại đang bày bán trên một kênh. */
function offered(b: Book, c: Channel): string[] {
  if (c === 'Cửa hàng') return b.products.flatMap((p) => p.variants.map((v) => v.id))
  if (c === 'Web riêng') return b.listings.filter((x) => x.state === 'live').flatMap((x) => x.variants)
  const on = new Set(b.market.filter((m) => m.channel === c && m.state === 'live').map((m) => m.productId))
  return b.products.filter((p) => on.has(p.id)).flatMap((p) => p.variants.map((v) => v.id))
}
/** Số tồn đúng ra kênh phải hiện: tồn bán được chung trừ phần giữ lại. */
const target = (b: Book, c: Online, all: Levels) =>
  Object.fromEntries(
    offered(b, c).map((id) => {
      const lost = c === 'Web riêng' ? undefined : b.lost?.[id]
      return [
        id,
        // Trên sàn, phân loại đang bị báo thiếu do chủ shop tự tắt, nên không đẩy số mới lên.
        lost?.off.includes(c)
          ? 0
          : lost?.qty
            ? (b.sync[c].pushed[id] ?? 0)
            : Math.max(0, all[id].free - b.sync[c].buffer),
      ]
    }),
  )

export type Gap = {
  variant: string
  shown: number
  right: number
  /** kênh hiện nhiều hơn số bán được */ over: boolean
}
/** Các phân loại mà kênh đang hiện sai số tồn. */
export function gapsOf(b: Book, c: Online, all = levels(b)): Gap[] {
  const right = target(b, c, all),
    { pushed } = b.sync[c]
  return [...new Set([...Object.keys(right), ...Object.keys(pushed)])]
    .map((variant) => ({
      variant,
      shown: pushed[variant] ?? 0,
      right: right[variant] ?? 0,
      over: (pushed[variant] ?? 0) > Math.max(0, all[variant]?.free ?? 0),
    }))
    .filter((g) => g.shown !== g.right)
    .sort((x, y) => Number(y.over) - Number(x.over) || y.shown - y.right - (x.shown - x.right))
}
/** Vì sao kênh nên hiện số đó: "kho bán được 2 − giữ lại 1 = nên hiện 1". Dùng chung cho màn Tổng quan và khung từng kênh. */
export function whyRight(b: Book, c: Online, g: Gap, all: Levels) {
  const free = Math.max(0, all[g.variant]?.free ?? 0),
    { buffer } = b.sync[c]
  return !free
    ? 'kho đã hết, nên hiện 0'
    : g.right !== Math.max(0, free - buffer)
      ? `nên hiện ${g.right}`
      : buffer
        ? `kho bán được ${free} − giữ lại ${buffer} = nên hiện ${g.right}`
        : `kho bán được ${free}, nên hiện ${g.right}`
}
/** Đẩy số tồn đúng lên kênh. Đây là mô phỏng trên dữ liệu mẫu, không gọi tới sàn nào. */
export const push = (b: Book, c: Online): Book => ({
  ...b,
  sync: { ...b.sync, [c]: { ...b.sync[c], pushed: target(b, c, levels(b)), at: new Date().toISOString() } },
})
/** Chỉ sửa các phân loại của một sản phẩm. Kênh hết lệch thì mới tính là vừa đồng bộ. */
export const pushProduct = (b: Book, p: Product): Book =>
  ONLINE.reduce((next, c) => {
    const gaps = gapsOf(next, c),
      mine = gaps.filter((g) => p.variants.some((v) => v.id === g.variant))
    if (!mine.length) return next
    if (mine.length === gaps.length) return push(next, c)
    return setSync(next, c, {
      pushed: { ...next.sync[c].pushed, ...Object.fromEntries(mine.map((g) => [g.variant, g.right])) },
    })
  }, b)
/** Đồng bộ mọi kênh đang lệch. */
export const pushAll = (b: Book): Book => ONLINE.reduce((next, c) => (gapsOf(next, c).length ? push(next, c) : next), b)
/** Kênh đang bật tự đồng bộ thì cập nhật ngay sau mỗi thay đổi về kho. */
export function autoSync(b: Book): Book {
  const all = levels(b)
  return ONLINE.reduce((next, c) => (next.sync[c].auto && gapsOf(next, c, all).length ? push(next, c) : next), b)
}
export type LostOn = { channel: Market; shown: number; off: boolean }
export type LostRow = { variant: string; lost: Lost; on: LostOn[] }
/** Các phân loại bị báo không tìm thấy, và từng sàn đang bán phân loại đó. Hết báo thiếu mà sàn vẫn tắt thì còn ở đây để nhắc bật lại. */
export const lostRows = (b: Book): LostRow[] =>
  Object.entries(b.lost ?? {}).map(([variant, lost]) => ({
    variant,
    lost,
    on: MARKETS.filter((c) => offered(b, c).includes(variant)).map((channel) => ({
      channel,
      shown: b.sync[channel].pushed[variant] ?? 0,
      off: lost.off.includes(channel),
    })),
  }))
/** Sàn cần chủ shop tắt, hoặc cần bật lại vì hàng đã đủ. */
export const lostTodo = (b: Book) =>
  lostRows(b).flatMap(({ variant, lost, on }) =>
    on
      .filter((x) => (lost.qty ? !x.off && x.shown > 0 : x.off))
      .map((x) => ({ variant, channel: x.channel, turnOff: lost.qty > 0 })),
  )
/** Ghi lại việc chủ shop vừa tắt hoặc bật một phân loại trên sàn. */
export function setOff(b: Book, variant: string, c: Market, off: boolean): Book {
  const x = b.lost?.[variant]
  if (!x) return b
  const rest = { ...b.lost },
    list = off ? [...x.off, c] : x.off.filter((k) => k !== c)
  if (x.qty || list.length) rest[variant] = { ...x, off: list }
  else delete rest[variant]
  const next = { ...b, lost: rest },
    shown = off ? 0 : Math.max(0, (levels(next)[variant]?.free ?? 0) - b.sync[c].buffer)
  return setSync(next, c, { pushed: { ...b.sync[c].pushed, [variant]: shown } })
}
export const setSync = (b: Book, c: Online, patch: Partial<Sync>): Book => ({
  ...b,
  sync: { ...b.sync, [c]: { ...b.sync[c], ...patch } },
})

/** Số đang bán của một sản phẩm trên một kênh; null là chưa bày bán ở kênh đó. */
export function onSale(b: Book, c: Channel, p: Product, all: Levels): number | null {
  if (c === 'Cửa hàng') return p.variants.reduce((s, v) => s + all[v.id].shop, 0)
  const ids = p.variants.map((v) => v.id).filter((id) => b.sync[c].pushed[id] !== undefined)
  return ids.length ? ids.reduce((s, id) => s + b.sync[c].pushed[id], 0) : null
}
/** Giá bán ở từng kênh có thể khác giá tại cửa hàng. */
export function priceOn(b: Book, c: Channel, variant: string) {
  const { product } = findVariant(b, variant)
  return (
    (c === 'Web riêng'
      ? b.listings.find((x) => x.id === product.id)?.price
      : c === 'Cửa hàng'
        ? undefined
        : b.market.find((m) => m.channel === c && m.productId === product.id)?.price) ?? product.price
  )
}

/** Màu và size tách từ tên phân loại, ví dụ "Đen, 41". */
export const partsOf = (name: string) => {
  const [color, size] = name.split(', ')
  return { color, size }
}

export type Measure = {
  all: number
  count: number
  revenue: number
  fee: number
  cost: number
  profit: number
  failed: number
}
/** Cộng một nhóm đơn: đơn huỷ và hoàn chỉ tính vào tỉ lệ. `profit` là lãi sau giá vốn và phí kênh. */
export function measure(b: Book, list: Order[]): Measure {
  const cost = new Map(b.products.flatMap((p) => p.variants.map((v) => [v.id, p.cost] as const))),
    good = list.filter(isSale)
  const add = (f: (o: Order) => number) => good.reduce((s, o) => s + f(o), 0)
  const revenue = add((o) => totalOf(o.lines)),
    fee = add((o) => o.fee ?? 0),
    spent = add((o) => o.lines.reduce((s, l) => s + l.qty * (cost.get(l.variant) ?? 0), 0))
  return {
    all: list.length,
    count: good.length,
    revenue,
    fee,
    cost: spent,
    profit: revenue - fee - spent,
    failed: list.length ? 1 - good.length / list.length : 0,
  }
}
export const agoText = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4))
  return m < 1
    ? 'vừa xong'
    : m < 60
      ? `${m} phút trước`
      : m < 1440
        ? `${Math.floor(m / 60)} giờ trước`
        : `${Math.floor(m / 1440)} ngày trước`
}
export const depot = (l: Level) => l.on - l.shop
