import type { Book } from './data'
import { type Cart, EMPTY_CART } from './Sell'

/** Việc nhân viên đang làm dở và những thứ chủ shop vừa xem, lưu riêng với sổ để tải lại trang hay mở màn khác không mất. */
const CART = 'voi-day-gio',
  GOT = 'voi-day-da-lay',
  SEEN = 'voi-day-vua-xem'
const read = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
const write = (key: string, value: unknown) => {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value))
    else localStorage.removeItem(key)
  } catch {
    /* trình duyệt chặn lưu trữ: chỉ giữ cho tới khi tải lại trang */
  }
}

/** Giỏ hàng của đúng nhân viên này, bỏ các món không còn trong sổ. */
export function loadCart(me: string, b: Book): Cart {
  const v = read(CART)
  if (v?.me !== me || !Array.isArray(v.cart?.lines)) return EMPTY_CART
  const known = new Set(b.products.flatMap((p) => p.variants.map((x) => x.id)))
  return { ...EMPTY_CART, ...v.cart, lines: (v.cart as Cart).lines.filter((l) => known.has(l.variant)) }
}
export const keepCart = (me: string, cart: Cart) => write(CART, cart === EMPTY_CART ? null : { me, cart })

/** Các món đã đánh dấu lấy của một đơn đang đóng gói. */
export const loadGot = (order: string): string[] => read(GOT)?.[order] ?? []
export function keepGot(b: Book, order: string, got: string[]) {
  const packing = new Set(b.orders.filter((o) => o.status === 'pack').map((o) => o.id))
  write(GOT, Object.fromEntries(Object.entries({ ...read(GOT), [order]: got }).filter(([id]) => packing.has(id))))
}

/** Mã các đơn, khách, sản phẩm chủ shop vừa xem, mới nhất đứng đầu. */
export const loadSeen = (): string[] => {
  const v = read(SEEN)
  return Array.isArray(v) ? v : []
}
export const keepSeen = (id: string) => write(SEEN, [id, ...loadSeen().filter((x) => x !== id)].slice(0, 12))

/** Khôi phục dữ liệu mẫu thì việc làm dở và những thứ vừa xem của sổ cũ cũng bỏ. */
export const forget = () => [CART, GOT, SEEN].forEach((k) => write(k, null))
