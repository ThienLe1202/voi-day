import { flushSync } from 'react-dom'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  ArrowsLeftRightIcon,
  BellIcon,
  BookmarkSimpleIcon,
  ChartBarIcon,
  CashRegisterIcon,
  GearSixIcon,
  GlobeSimpleIcon,
  HouseIcon,
  MagnifyingGlassIcon,
  PackageIcon,
  ArrowsClockwiseIcon,
  PlusIcon,
  PresentationChartIcon,
  ReceiptIcon,
  StorefrontIcon,
  SneakerIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon,
  WarehouseIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { type Found, QuickFind } from './QuickFind'
import { Confirm } from './Confirm'
import { AddDialog, ItemPanel } from './ItemDialog'
import { HomeView } from './Home'
import { type OrderTab, OrderDialog, OrdersView, doneText } from './Orders'
import { OrderPage } from './OrderPage'
import { ProductDialog, ProductPanel, ProductsView, StockDialog, type StockTask } from './Products'
import { CustomerDialog, CustomerPanel, CustomersView } from './Customers'
import { PurchasePanel, SupplierDialog, SupplierPanel, SuppliersView, type SupplyTab } from './Suppliers'
import { ReportsView } from './Reports'
import { ChannelPanel, type ChannelTab, ChannelsView, MarketPanel } from './Channels'
import {
  MARKETS,
  ONLINE,
  type Online,
  autoSync,
  lostTodo,
  push,
  pushAll,
  pushProduct,
  setOff,
  setSync,
} from './channels'
import { ListingDialog, canPublish } from './Listing'
import { ShiftDialog, StoreView, type StoreTask, TransferDialog } from './Store'
import { type LostActions } from './Lost'
import { ReturnDialog, type ReturnAsk } from './Return'
import { gapOf, newGaps, seeGap, startShift } from './store'
import { restartAt } from './back'
import { sampleBook, withColors, withTraits, withWide } from './sample'
import { sourcesOf, withSources } from './source'
import {
  type Product,
  type Customer,
  type Order,
  type Status,
  type Supplier,
  TEAM,
  cancelPurchase,
  countOf,
  createOrder,
  lateOrders,
  levels,
  noPlace,
  setPlace,
  purchase,
  receivePurchase,
  clearLost,
  findVariant,
  recount,
  reopen,
  setMissing,
  setNote,
  setStatus,
  shortOrders,
  transfer,
  variantHealth,
} from './shop'
import { DebtView, ForecastView, LedgerView } from './views'
import { THEMES, type Theme, useTheme } from './theme'
import { forget, keepSeen } from './kept'
import { undoChange } from './undo'
import { type Role, RoleMenu, firstRole, keepRole, onDuty, staffViewFromHash } from './role'
import { StaffApp } from './StaffApp'
import { AppMode, PageTabs, TabBar, useAppShell } from '@/components/mobile'
import { OrderList } from './mobile/OrderList'
import { OrderDetail } from './mobile/OrderDetail'
import { CustomerList } from './mobile/CustomerList'
import { ItemDetail } from './mobile/ItemDetail'
import { LedgerList } from './mobile/LedgerList'
import { ProductList } from './mobile/ProductList'
import { useNarrow } from './Panel'
import {
  type Book,
  type Source,
  type Item,
  type Kind,
  type Move,
  byDate,
  dayAt,
  dong,
  isDebt,
  millions,
  moveItem,
  offsetOf,
  planProgress,
  planStart,
  setPlans,
  shortDate,
  toToday,
  withActual,
} from './data'
import { Button } from '@/components/ui/button'

/** Mã đơn trong tên khoản luôn nằm trọn trên một dòng: "Kênh đại lý Vunaro, đơn NH101" chỉ xuống dòng trước chữ "đơn". */
const keepCode = (name: string) => name.replace(/đơn ((?:NH|VD)\d+)/, 'đơn\u00a0$1')

const KEY = 'voi-day-v8'
const VIEWS = [
  { id: 'trang-chu', label: 'Trang chủ', Icon: HouseIcon },
  { id: 'bao-cao', label: 'Báo cáo', Icon: PresentationChartIcon },
  { id: 'don-hang', label: 'Đơn hàng', Icon: PackageIcon },
  { id: 'kenh-ban', label: 'Kênh bán', Icon: GlobeSimpleIcon },
  { id: 'cua-hang', label: 'Cửa hàng', Icon: CashRegisterIcon },
  { id: 'khach-hang', label: 'Khách hàng', Icon: UsersIcon },
  { id: 'san-pham', label: 'Sản phẩm', Icon: SneakerIcon },
  { id: 'nha-cung-cap', label: 'Nhà cung cấp', Icon: TruckIcon },
  { id: 'tong-quan', label: 'Dự báo', Icon: ChartBarIcon },
  { id: 'giao-dich', label: 'Giao dịch', Icon: ReceiptIcon },
  { id: 'cong-no', label: 'Công nợ', Icon: ArrowsLeftRightIcon },
]
/** Các nhóm ở thanh bên. Trên điện thoại mỗi nhóm thành một mục, các màn trong nhóm thành thẻ ở đầu trang. */
const SECTIONS = [
  { label: 'Bán hàng', Icon: StorefrontIcon, ids: ['don-hang', 'kenh-ban', 'cua-hang', 'khach-hang'] },
  { label: 'Kho hàng', Icon: WarehouseIcon, ids: ['san-pham', 'nha-cung-cap'] },
  { label: 'Tài chính', Icon: WalletIcon, ids: ['tong-quan', 'giao-dich', 'cong-no'] },
]

/** Thứ tự tab trên điện thoại, khi khác với menu máy tính: trang hay dùng đứng trước. */
const PHONE_ORDER: Record<string, string[]> = { 'Bán hàng': ['don-hang', 'khach-hang', 'kenh-ban', 'cua-hang'] }

/** Điện thoại chỉ có một ô tìm, nên nhóm kết quả hợp với màn đang xem được đưa lên đầu. */
const FOUND_FIRST: Record<string, Found> = {
  'don-hang': 'Đơn hàng',
  'khach-hang': 'Khách hàng',
  'san-pham': 'Sản phẩm',
  'nha-cung-cap': 'Nhà cung cấp',
  'tong-quan': 'Thu chi',
  'giao-dich': 'Thu chi',
  'cong-no': 'Thu chi',
}

/** Sổ đọc từ bộ nhớ trình duyệt, trống nếu hỏng hoặc thiếu phần nào. */
function parseBook(text: string | null): Book | null {
  try {
    const saved = JSON.parse(text ?? 'null')
    if (
      [
        'items',
        'products',
        'orders',
        'moves',
        'customers',
        'suppliers',
        'purchases',
        'transfers',
        'shifts',
        'listings',
        'market',
      ].every((k) => Array.isArray(saved?.[k])) &&
      saved.sync
    )
      return saved
  } catch {
    /* dữ liệu hỏng thì coi như không có */
  }
  return null
}
function loadBook(): Book {
  let saved: Book | null = null
  try {
    saved = parseBook(localStorage.getItem(KEY))
  } catch {
    /* trình duyệt chặn lưu trữ: dùng dữ liệu mẫu */
  }
  return saved ? withSources(withColors(withTraits(withWide(setPlans(toToday(saved)))))) : sampleBook()
}
/** Trang chi tiết đơn có địa chỉ riêng, ví dụ #don-hang-VD1042, để nút lùi của trình duyệt và link chép ra dùng được. */
const ORDER_HASH = /^#don-hang-(VD\d+)$/
const orderFromHash = () => ORDER_HASH.exec(location.hash)?.[1] ?? null
const viewFromHash = () =>
  orderFromHash() ? 'don-hang' : (VIEWS.find((v) => v.id === location.hash.slice(1))?.id ?? VIEWS[0].id)
/** Chỗ đang xem trước khi mở trang đơn: màn, khung chi tiết, vị trí cuộn và nút vừa bấm. */
type Place = { view: string; openId: string | null; y: number; focus: Element | null }

export function App() {
  const { theme, mode, choose } = useTheme()
  const narrow = useNarrow()
  const [book, setRaw] = useState(loadBook)
  /** Mọi thay đổi đi qua đây, để kênh đang bật tự đồng bộ luôn khớp tồn. */
  const setBook = (next: Book | ((b: Book) => Book)) =>
    setRaw((b) => autoSync(typeof next === 'function' ? next(b) : next))
  const [role, setRole] = useState(() => firstRole(book))
  /** chủ shop trên điện thoại: web chạy như một ứng dụng, dùng bộ component riêng */ const app =
    narrow && role === 'owner'
  useAppShell(app)
  const [view, setView] = useState(viewFromHash)
  const lastView = useRef(view)
  const [preview, setPreview] = useState<Move | null>(null)
  const [adding, setAdding] = useState<Kind | null>(null)
  const [debt, setDebt] = useState<Kind>('in')
  const [openId, setOpenId] = useState<string | null>(null)
  const [orderCode, setOrderCode] = useState(orderFromHash)
  const origin = useRef<Place | null>(null),
    back = useRef<Place | null>(null)
  const [finding, setFinding] = useState(false)
  const [tab, setTab] = useState<OrderTab>('all')
  /** tăng thì danh sách đơn bắt đầu lại với bộ lọc trống */ const [listKey, setListKey] = useState(0)
  const [ordering, setOrdering] = useState<{ counter?: boolean; customer?: Customer } | null>(null)
  const [supply, setSupply] = useState<SupplyTab>('orders')
  const [person, setPerson] = useState<{ customer?: Customer } | null>(null)
  const [vendor, setVendor] = useState<{ supplier?: Supplier } | null>(null)
  const [channel, setChannel] = useState('all')
  const [channelTab, setChannelTab] = useState<ChannelTab>('all')
  const [listing, setListing] = useState<{ product?: string } | null>(null)
  const [store, setStore] = useState<StoreTask | null>(null)
  const [asking, setAsking] = useState<ReturnAsk | null>(null)
  const [task, setTask] = useState<StockTask | null>(null)

  /** Sổ mới nhất cho các hàm chỉ gắn một lần lúc mở trang. */
  /** hàng ca bán cần cuộn tới khi menu chuông đóng xong */
  const gapRow = useRef('')
  /** mục cần cuộn tới khi màn kế tiếp hiện ra */
  const jump = useRef('')
  const bookNow = useRef(book)
  useEffect(() => {
    bookNow.current = book
  }, [book])
  useEffect(() => keepRole(role), [role])
  // Sang màn khác thì bỏ bộ lọc đơn, vì từ khoá cũng không còn.
  useEffect(() => {
    if (view === 'don-hang') return
    setTab('all')
    setChannel('all')
  }, [view])
  // Trang để mở qua đêm thì dời ngày khi người xem quay lại.
  useEffect(() => {
    const wake = () => document.visibilityState === 'visible' && setRaw(toToday)
    document.addEventListener('visibilitychange', wake)
    return () => document.removeEventListener('visibilitychange', wake)
  }, [])
  // Chủ shop và nhân viên mở ở hai tab thì tab này nhận ngay thay đổi của tab kia.
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      const next = e.key === KEY && parseBook(e.newValue)
      if (next) setRaw(next)
    }
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(book))
    } catch {
      toast('Trình duyệt hết chỗ lưu. Ảnh mới sẽ mất khi tải lại trang.', { id: 'full' })
    }
  }, [book])
  useEffect(() => {
    const go = () => {
      const view = viewFromHash(),
        code = orderFromHash()
      // Từ trang đơn về lại đúng màn đã mở nó thì trả lại chỗ đang xem.
      back.current = !code && origin.current?.view === view ? origin.current : null
      if (!code) origin.current = null
      if (staffViewFromHash()) setRole((r) => (r === 'owner' ? onDuty(bookNow.current) : r))
      setView(view)
      setOrderCode(code)
      setAsking(null)
      setPreview(null)
      setOpenId(back.current?.openId ?? null)
    }
    history.scrollRestoration = 'manual'
    addEventListener('hashchange', go)
    return () => removeEventListener('hashchange', go)
  }, [])
  useLayoutEffect(() => {
    // Trên điện thoại trang đơn trượt lên trên danh sách, nên danh sách bên dưới đứng yên.
    const over = app && orderCode && lastView.current === view
    lastView.current = view
    if (over) return
    scrollTo(0, back.current?.y ?? 0)
    if (jump.current) document.getElementById(jump.current)?.scrollIntoView()
    jump.current = ''
    if (back.current?.focus?.isConnected) (back.current.focus as HTMLElement).focus({ preventScroll: true })
    // Chỉ chạy khi đổi màn hoặc mở, đóng đơn; xoay máy thì giữ nguyên chỗ đang xem.
  }, [view, orderCode])

  /** `next` là sổ ngay sau thao tác, có nó thì thông báo có nút Hoàn tác cho riêng thao tác đó. */
  const notify = (text: string, next?: Book) =>
    toast(text, {
      id: 'status',
      duration: 7000,
      action: next &&
        next !== book && {
          label: 'Hoàn tác',
          onClick: () => {
            setBook((b) => undoChange(b, book, next))
            setPreview(null)
          },
        },
    })
  const change = (text: string, next: Book) => {
    notify(text, next)
    setBook(next)
    setPreview(null)
    setAdding(null)
    setOpenId(null)
  }
  /** Lưu mà vẫn giữ khung chi tiết đang mở. */
  const save = (text: string, next: Book) => {
    notify(text, next)
    setBook(next)
    setOrdering(null)
    setTask(null)
    setPerson(null)
    setVendor(null)
    setListing(null)
    setStore(null)
    setAsking(null)
  }
  const update = (id: string, patch: Partial<Item>): Book => ({
    ...book,
    items: book.items.map((t) => (t.id === id ? { ...t, ...patch } : t)),
  })

  /** Các màn đọc `shown`, mọi thay đổi vẫn ghi trên `book`. */
  const shown = useMemo(() => withActual(book), [book]),
    plan = planProgress(book.items).get(openId ?? '')
  const opened = book.items.find((t) => t.id === openId)
  const order = book.orders.find((o) => o.code === orderCode),
    product = book.products.find((p) => p.id === openId)
  const customer = book.customers.find((c) => c.id === openId),
    supplier = book.suppliers.find((x) => x.id === openId),
    bought = book.purchases.find((o) => o.id === openId)
  /** đơn, khách hoặc sản phẩm đang mở, ghi lại để ô tìm nhanh gợi ý */
  const viewing = customer?.id ?? product?.id ?? order?.id
  useEffect(() => {
    if (viewing && role === 'owner') keepSeen(viewing)
  }, [viewing, role])
  const showOrder = (code: string) => {
    if (!order) origin.current = { view, openId, y: scrollY, focus: document.activeElement }
    setOpenId(null)
    location.hash = `don-hang-${code}`
  }
  /** Đơn hàng mở thành trang riêng, mọi thứ khác mở trong khung chi tiết bên phải. */
  const open = (id: string) => {
    const o = book.orders.find((x) => x.id === id)
    if (o) showOrder(o.code)
    else setOpenId(id)
  }
  const source = VIEWS.find((v) => v.id === (origin.current?.view ?? 'don-hang'))!
  const online = ONLINE.find((c) => c === openId),
    tin = book.market.find((m) => m.id === openId)
  const syncNow = (c: Online) => save(`Đã đồng bộ ${c}`, push(book, c)),
    fixChannel = (c: Online, auto: boolean) =>
      save(
        auto && !book.sync[c].auto ? `Đã đồng bộ ${c} và bật lại tự đồng bộ` : `Đã đồng bộ ${c}`,
        setSync(push(book, c), c, { auto }),
      ),
    syncStock = (p?: Product) =>
      p ? save(`Đã đồng bộ ${p.name}`, pushProduct(book, p)) : save('Đã đồng bộ mọi kênh đang lệch', pushAll(book))
  /** Đăng hoặc ẩn nhiều trang bán. Trang chưa đủ ảnh, giá, mô tả thì chưa đăng được. */
  const publish = (ids: string[], state: 'live' | 'hidden') => {
    const ok = book.listings
        .filter((l) => ids.includes(l.id) && (state === 'hidden' || canPublish(l)))
        .map((l) => l.id),
      left = ids.length - ok.length
    if (!ok.length) return notify('Trang bán còn thiếu ảnh, giá hoặc mô tả nên chưa đăng được')
    save(
      `${state === 'live' ? 'Đã đăng' : 'Đã ẩn'} ${ok.length} sản phẩm${left ? `, ${left} sản phẩm còn thiếu thông tin` : ''}`,
      {
        ...book,
        listings: book.listings.map((l) => (ok.includes(l.id) ? { ...l, state, date: dayAt(0) } : l)),
      },
    )
  }
  const lostActions: LostActions = {
    onCount: (product) => setTask({ mode: 'count', product }),
    onFound: (variant) => save('Đã ghi nhận tìm thấy hàng', clearLost(book, [variant])),
    onOff: (variant, c, off) =>
      save(off ? `Đã ghi nhận tắt trên ${c}` : `Đã ghi nhận bật lại trên ${c}`, setOff(book, variant, c, off)),
  }
  /** đang hỏi lại trước khi khôi phục dữ liệu mẫu */ const [resetting, setResetting] = useState(false)
  const add = (kind: Kind = view === 'cong-no' ? debt : 'out') => {
    setOpenId(null)
    setAdding(kind)
  }
  const showDebt = (kind: Kind) => {
    setDebt(kind)
    location.hash = 'cong-no'
  }
  const late = shown.items.filter((t) => isDebt(t) && t.kind === 'in' && offsetOf(t.date) < 0),
    pinned = shown.items.filter((t) => t.pinned && !t.done).sort(byDate)
  const all = levels(book),
    fresh = book.orders.filter((o) => o.status === 'new'),
    todo = book.orders.filter((o) => o.status === 'new' || o.status === 'pack'),
    lacking = shortOrders(book, all),
    lost = book.orders.filter((o) => o.missing && lacking.has(o.id)),
    waiting = lacking.size - lost.length,
    slow = lateOrders(book, lacking),
    overdue = book.purchases.filter((p) => p.status === 'wait' && offsetOf(p.expected) < 0),
    gaps = newGaps(book),
    markets = lostTodo(book)
  const empty = book.products.flatMap((p) =>
    p.variants.filter((v) => variantHealth(p, all[v.id]) === 'out').map((v) => ({ p, v })),
  )
  const alerts =
    fresh.length +
    empty.length +
    late.length +
    lost.length +
    (waiting ? 1 : 0) +
    (slow.size ? 1 : 0) +
    overdue.length +
    gaps.length +
    markets.length
  /** Mở trang Cửa hàng, cuộn tới ca bị lệch và ghi là đã xem. */
  const showGap = (id: string) => {
    setBook((b) => seeGap(b, id))
    setOpenId(null)
    location.hash = 'cua-hang'
    gapRow.current = `ca-${id}`
  }
  const section = SECTIONS.find((x) => x.ids.includes(view)),
    finance = section?.label === 'Tài chính'
  const buy = (from?: string) => setTask({ mode: 'in', product: (empty[0]?.p ?? book.products[0]).id, supplier: from })
  const showOrders = (t: OrderTab) => {
    setTab(t)
    setChannel('all')
    location.hash = 'don-hang'
  }
  /** tin trên sàn chưa nối với sản phẩm nào trong kho */ const loose = book.market.find((m) => !m.productId)
  const [addLabel, onAddClick]: [string, () => void] = finance
    ? ['Thêm khoản', () => add()]
    : view === 'san-pham'
      ? ['Thêm sản phẩm', () => setTask({ mode: 'new' })]
      : view === 'nha-cung-cap'
        ? ['Nhập hàng', () => buy()]
        : view === 'kenh-ban' && channelTab === 'market'
          ? loose
            ? ['Nối sản phẩm', () => setOpenId(loose.id)]
            : ['Đồng bộ tồn', () => save('Đã đồng bộ Shopee và TikTok Shop', MARKETS.reduce(push, book))]
          : view === 'kenh-ban' && channelTab === 'all'
            ? ['Đồng bộ tồn', () => save('Đã đồng bộ ba kênh trên mạng', ONLINE.reduce(push, book))]
            : view === 'kenh-ban'
              ? [
                  'Đăng lên web',
                  () => {
                    setOpenId(null)
                    setListing({})
                  },
                ]
              : view === 'cua-hang'
                ? ['Bán tại quầy', () => sellNow()]
                : view === 'khach-hang'
                  ? ['Thêm khách', () => setPerson({})]
                  : ['Tạo đơn', () => newOrder()]
  const newOrder = () => {
    setOpenId(null)
    setOrdering({})
  }
  const sellNow = () => {
    setOpenId(null)
    setOrdering({ counter: true })
  }
  const advance = (ids: string[], to: Status) => {
    let next = book
    // Gửi lần lượt từng đơn: đơn trước có thể lấy hết hàng của đơn sau.
    const moved = ids.filter((id) => {
      if (to === 'ship' && (shortOrders(next).has(id) || noPlace(book.orders.find((o) => o.id === id)!))) return false
      next = setStatus(next, id, to)
      return true
    })
    const codes = moved.map((id) => book.orders.find((o) => o.id === id)!.code),
      left = ids.length - moved.length
    save(
      moved.length
        ? doneText(to, codes) + (left ? `, ${left} đơn chưa gửi được` : '')
        : 'Đơn thiếu hàng hoặc thiếu địa chỉ nên chưa gửi được',
      next,
    )
  }
  /** Vào Đơn hàng từ menu thì danh sách mở lại từ đầu. Lùi từ trang đơn không đi qua đây nên bộ lọc còn nguyên. */
  const fresher = (id: string) =>
    id === 'don-hang'
      ? () => {
          origin.current = null
          setTab('all')
          setChannel('all')
          setListKey((k) => k + 1)
        }
      : undefined
  const link = (id: string) => {
    const { label, Icon } = VIEWS.find((v) => v.id === id)!
    return (
      <a href={`#${id}`} aria-current={view === id ? 'page' : undefined} onClick={fresher(id)}>
        <Icon width="16" height="16" />
        {label}
        {id === 'cong-no' && late.length > 0 && (
          <small aria-label={`${late.length} khoản quá hạn`}>{late.length}</small>
        )}
        {id === 'don-hang' && todo.length > 0 && (
          <small aria-label={`${todo.length} đơn cần xử lý`}>{todo.length}</small>
        )}
      </a>
    )
  }
  const move = (m: Move) => change(`Đã dời sang ${shortDate(dayAt(m.offset))}`, moveItem(book, m))
  const copy = (text: string, done: string) =>
    navigator.clipboard.writeText(text).then(
      () => notify(done),
      () => notify('Trình duyệt không cho chép'),
    )
  const remind = (id: string, text: string) =>
    navigator.clipboard.writeText(text).then(
      () => {
        setBook((b) => ({ ...b, items: b.items.map((t) => (t.id === id ? { ...t, reminded: dayAt(0) } : t)) }))
        notify('Đã chép lời nhắc')
      },
      () => notify('Trình duyệt không cho chép'),
    )

  const title = order ? `Đơn ${order.code}` : VIEWS.find((v) => v.id === view)!.label
  useEffect(() => {
    if (role === 'owner') document.title = `${title} | Vơi Đầy`
  }, [role, title])

  const pickRole = (r: Role, to = 'quay') => {
    setOpenId(null)
    setFinding(false)
    restartAt(r === 'owner' ? 'trang-chu' : to, () => flushSync(() => setRole(r)))
  }
  if (role !== 'owner')
    return (
      <>
        <StaffApp
          key={role}
          me={role}
          book={book}
          theme={theme}
          onTheme={choose}
          onRole={(r) => pickRole(r)}
          onSave={(text, next, undo = true) => {
            if (text) notify(text, undo ? next : undefined)
            setBook(next)
          }}
        />
        <Toaster theme={mode} position="bottom-center" mobileOffset={{ bottom: 84 }} />
      </>
    )

  const addButton = (
    <Button
      variant={narrow ? 'default' : 'ghost'}
      className="add text-sm font-medium max-[860px]:h-10"
      onClick={onAddClick}
    >
      {addLabel === 'Đồng bộ tồn' ? <ArrowsClockwiseIcon size={15} /> : <PlusIcon size={15} />}
      {addLabel}
    </Button>
  )
  /** Máy tính mở từ nút bánh răng, điện thoại nằm trong menu tài khoản. */
  const settings = (
    <>
      <DropdownMenuLabel>Giao diện</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={theme} onValueChange={(v) => choose(v as Theme)}>
        {Object.entries(THEMES).map(([k, label]) => (
          <DropdownMenuRadioItem key={k} value={k}>
            {label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Dữ liệu mẫu, lưu trên trình duyệt này, ngày tự dời theo hôm nay</DropdownMenuLabel>
      <DropdownMenuItem className="text-danger focus:text-danger" onSelect={() => setResetting(true)}>
        Khôi phục dữ liệu mẫu
      </DropdownMenuItem>
    </>
  )

  /** Đánh dấu một khoản đã thu hoặc đã trả hôm nay. */
  const finish = (t: Item, source?: Source) =>
    change(
      t.kind === 'in' ? 'Đã ghi nhận tiền vào' : 'Đã ghi nhận tiền ra',
      update(t.id, {
        done: true,
        date: dayAt(0),
        ...(source && { source }),
        ...(plan && { amount: plan.left, from: undefined }),
      }),
    )
  /** Số của khách đứng tên khoản này: tìm qua đơn, không có đơn thì tìm theo tên. */
  const phoneOf = (t: Item) => {
    const id = book.orders.find((o) => o.itemId === t.id && o.pay === 'later')?.customerId
    return book.customers.find((c) => (id ? c.id === id : c.name === t.name))?.phone || undefined
  }
  const itemProps = (t: Item) => ({
    item: t,
    onClose: () => setOpenId(null),
    onSave: (v: Omit<Item, 'id'>) => change('Đã lưu thay đổi', update(t.id, v)),
    onDelete: () => change('Đã xoá khoản', { ...book, items: book.items.filter((x) => x.id !== t.id) }),
    orders: book.orders.filter((o) => o.itemId === t.id || o.deposit?.itemId === t.id || o.refundItem === t.id),
    plan,
    phone: phoneOf(t),
    purchase: book.purchases.find((o) => o.itemId === t.id || o.owedId === t.id),
    onOpen: open,
    onRemind: (text: string) => remind(t.id, text),
  })
  const needIn = (product: string, need: string[]) => setTask({ mode: 'in', product, need })
  const listProps = { book, tab, setTab, channel, setChannel, openId, onOpen: open, onAdvance: advance, onBuy: needIn }
  const orderProps = (o: Order) => ({
    order: o,
    book,
    item: book.items.find((t) => t.id === o.itemId),
    onOpen: open,
    onStatus: (to: Status) => advance([o.id], to),
    onAsk: setAsking,
    onReopen: () => save(`Đã mở lại đơn ${o.code}`, reopen(book, o.id)),
    onPlace: (place: string) => save(`Đã lưu địa chỉ đơn ${o.code}`, setPlace(book, o.id, place)),
    onNote: (note: string) =>
      save(note ? `Đã lưu ghi chú đơn ${o.code}` : `Đã bỏ ghi chú đơn ${o.code}`, setNote(book, o.id, note)),
    onCopy: copy,
    onFound: () => save('Đã gỡ báo thiếu hàng', setMissing(book, o.id)),
    onBuy: needIn,
  })

  return (
    <AppMode value={app}>
      <div
        className="app"
        data-panel={opened || product || customer || supplier || bought || online || tin ? '' : undefined}
      >
        {!app && (
          <header className="rail">
            <a className="brand" href="#trang-chu">
              <svg width="24" height="24" viewBox="0 0 30 30" aria-hidden="true">
                <path
                  d="M4 3h22v24l-3.700-2.400L18.700 27 15 24.600 11.300 27 7.700 24.600 4 27z"
                  fill="var(--logo-yellow)"
                />
                <path
                  d="M4 15c4-4 7-4 11 0s7 4 11 0v12l-3.700-2.400L18.700 27 15 24.600 11.300 27 7.700 24.600 4 27z"
                  fill="var(--logo-pink)"
                />
              </svg>
              Vơi Đầy
            </a>
            <nav aria-label="Chính">
              {link('trang-chu')}
              {link('bao-cao')}
              {SECTIONS.map(({ label, Icon, ids }) => (
                <Fragment key={label}>
                  <hr />
                  <h2>{label}</h2>
                  <div className="group">
                    {ids.map((id) => (
                      <Fragment key={id}>{link(id)}</Fragment>
                    ))}
                  </div>
                  <a
                    className="narrow"
                    href={`#${ids[0]}`}
                    aria-current={ids.includes(view) ? 'page' : undefined}
                    onClick={fresher(ids[0])}
                  >
                    <Icon width="16" height="16" />
                    {label}
                    {label === 'Bán hàng' && todo.length > 0 && <small>{todo.length}</small>}
                  </a>
                </Fragment>
              ))}
            </nav>
            <div className="pins">
              <h2>
                Khoản thu chi đã ghim
                <BookmarkSimpleIcon size={14} aria-hidden="true" />
              </h2>
              {pinned.map((t) => (
                <button key={t.id} onClick={() => setOpenId(t.id)}>
                  {t.kind === 'in' ? <ArrowUpRightIcon size={16} /> : <ArrowDownRightIcon size={16} />}
                  <span title={t.name}>{keepCode(t.name)}</span>
                  <small className="money">
                    {t.kind === 'in' ? 'Phải thu' : 'Phải trả'} {millions(t.amount)}, {shortDate(t.date)}
                  </small>
                </button>
              ))}
              {!pinned.length && <p>Mở một khoản rồi bấm dấu trang để ghim.</p>}
            </div>
          </header>
        )}
        <main>
          <div className="topbar">
            {narrow ? (
              <>
                <RoleMenu role={role} book={book} onRole={(r) => pickRole(r)} settings={settings} />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="tool ml-auto size-11"
                  aria-label="Tìm đơn, khách, sản phẩm, thu chi"
                  onClick={() => setFinding(true)}
                >
                  <MagnifyingGlassIcon size={17} />
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  className="search mr-auto -ml-3 text-sm font-medium max-[860px]:h-11"
                  aria-label="Tìm đơn, khách, sản phẩm, thu chi"
                  onClick={() => setFinding(true)}
                >
                  <MagnifyingGlassIcon size={15} />
                  <span className="max-[560px]:hidden">Tìm đơn, khách, sản phẩm, thu chi</span>
                </Button>
                {addButton}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="tool max-[860px]:h-11 max-[860px]:w-9"
                      aria-label="Cài đặt"
                    >
                      <GearSixIcon size={17} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">{settings}</DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="tool max-[860px]:size-11"
                  aria-label={`Thông báo, ${alerts} việc`}
                >
                  <BellIcon size={17} />
                  {alerts > 0 && <i />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                onCloseAutoFocus={(e) => {
                  const row = gapRow.current && document.getElementById(gapRow.current)
                  gapRow.current = ''
                  if (!row) return
                  // Mặc định menu trả tiêu điểm về nút chuông, kéo trang lên đầu.
                  e.preventDefault()
                  row.focus({ preventScroll: true })
                  row.scrollIntoView({ block: 'center' })
                }}
              >
                {app && <DropdownMenuLabel className="m-menu-title">Thông báo</DropdownMenuLabel>}
                {fresh.length > 0 && (
                  <DropdownMenuItem onSelect={() => showOrders('new')}>
                    {fresh.length} đơn chờ xác nhận
                  </DropdownMenuItem>
                )}
                {waiting > 0 && (
                  <DropdownMenuItem onSelect={() => showOrders('short')}>{waiting} đơn thiếu hàng</DropdownMenuItem>
                )}
                {slow.size > 0 && (
                  <DropdownMenuItem onSelect={() => showOrders('late')}>{slow.size} đơn trễ hẹn</DropdownMenuItem>
                )}
                {lost.length > 0 && (
                  <>
                    <DropdownMenuLabel>Nhân viên báo không tìm thấy hàng</DropdownMenuLabel>
                    {lost.map((o) => (
                      <DropdownMenuItem key={o.id} onSelect={() => open(o.id)}>
                        Đơn {o.code}, {o.customer}
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                {markets.length > 0 && (
                  <>
                    <DropdownMenuLabel>Cần làm trên sàn</DropdownMenuLabel>
                    {markets.map(({ variant, channel, turnOff }) => {
                      const f = findVariant(book, variant)
                      return (
                        <DropdownMenuItem
                          key={variant + channel}
                          onSelect={() => {
                            setOpenId(null)
                            location.hash = 'kenh-ban'
                          }}
                        >
                          {turnOff ? 'Tắt' : 'Bật lại'} trên {channel}: {f.product.name}, {f.variant.name}
                        </DropdownMenuItem>
                      )
                    })}
                  </>
                )}
                {overdue.length > 0 && (
                  <>
                    <DropdownMenuLabel>Đơn nhập trễ hẹn</DropdownMenuLabel>
                    {overdue.map((p) => (
                      <DropdownMenuItem key={p.id} onSelect={() => open(p.id)}>
                        {p.code}, {book.suppliers.find((s) => s.id === p.supplierId)?.name}, trễ {-offsetOf(p.expected)}{' '}
                        ngày
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                {gaps.length > 0 && (
                  <>
                    <DropdownMenuLabel>Lệch két</DropdownMenuLabel>
                    {gaps.map((s) => (
                      <DropdownMenuItem key={s.id} onSelect={() => showGap(s.id)}>
                        {s.name} {shortDate(s.date)}, {s.staff} {gapOf(book, s) < 0 ? 'thiếu' : 'dư'}{' '}
                        {dong(Math.abs(gapOf(book, s)))}
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                {empty.length > 0 && (
                  <>
                    <DropdownMenuLabel>Hết hàng để bán</DropdownMenuLabel>
                    {empty.slice(0, 5).map(({ p, v }) => (
                      <DropdownMenuItem key={v.id} onSelect={() => setOpenId(p.id)}>
                        {p.name}, {v.name}
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                {late.length > 0 && (
                  <>
                    <DropdownMenuLabel>Quá hạn thu</DropdownMenuLabel>
                    {late.map((t) => (
                      <DropdownMenuItem key={t.id} onSelect={() => setOpenId(t.id)}>
                        {t.name}, {millions(t.amount)}
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                {!alerts && <DropdownMenuLabel>Không có việc nào cần chú ý</DropdownMenuLabel>}
              </DropdownMenuContent>
            </DropdownMenu>
            {narrow ? addButton : <RoleMenu role={role} book={book} onRole={(r) => pickRole(r)} />}
          </div>
          {app && section && (
            <PageTabs
              label={section.label}
              tabs={(PHONE_ORDER[section.label] ?? section.ids).map((id) => ({
                label: VIEWS.find((v) => v.id === id)!.label,
                href: `#${id}`,
                on: view === id,
                count: id === 'cong-no' ? late.length : 0,
                onPress: fresher(id),
              }))}
            />
          )}
          {view === 'trang-chu' && (
            <HomeView
              book={shown}
              onOpen={open}
              onAdd={add}
              onDebt={showDebt}
              onHeld={() => {
                jump.current = 'tien-chua-ve'
                location.hash = 'tong-quan'
              }}
              onBring={() => {
                jump.current = 'can-mang-ra'
                location.hash = 'cua-hang'
              }}
              onOrders={showOrders}
              onNewOrder={newOrder}
              onSell={sellNow}
              onMove={(product, variant) => setStore({ kind: 'move', product, variant })}
              onReceive={(product) => setTask({ mode: 'in', product })}
            />
          )}
          {/* Danh sách chỉ được ẩn đi khi xem một đơn, để từ khoá, bộ lọc và số dòng đã mở còn nguyên lúc quay lại. */}
          {view === 'don-hang' && (
            <div hidden={!!order && !app} inert={!!order}>
              {app ? <OrderList key={listKey} {...listProps} /> : <OrdersView key={listKey} {...listProps} />}
            </div>
          )}
          {order && !app && (
            <OrderPage key={order.id} {...orderProps(order)} from={{ href: `#${source.id}`, label: source.label }} />
          )}
          {view === 'kenh-ban' && (
            <ChannelsView
              book={book}
              tab={channelTab}
              setTab={setChannelTab}
              openId={openId}
              onOpen={open}
              onEdit={(product) => setListing({ product })}
              onSync={syncNow}
              onFix={fixChannel}
              onSyncStock={syncStock}
              onPublish={publish}
              lost={lostActions}
            />
          )}
          {view === 'cua-hang' && (
            <StoreView
              book={book}
              openId={openId}
              onOpen={open}
              onSell={sellNow}
              onTask={setStore}
              onStaff={() => pickRole(onDuty(book), 'ca-cua-toi')}
            />
          )}
          {view === 'san-pham' &&
            (app ? (
              <ProductList book={book} onOpen={open} lost={lostActions} />
            ) : (
              <ProductsView book={book} openId={openId} onOpen={open} lost={lostActions} />
            ))}
          {view === 'khach-hang' &&
            (app ? (
              <CustomerList book={book} onOpen={open} />
            ) : (
              <CustomersView book={book} openId={openId} onOpen={open} />
            ))}
          {view === 'nha-cung-cap' && (
            <SuppliersView
              book={book}
              tab={supply}
              setTab={setSupply}
              openId={openId}
              onOpen={open}
              onNew={() => setVendor({})}
            />
          )}
          {view === 'bao-cao' && <ReportsView book={shown} openId={openId} onOpen={open} />}
          {view === 'tong-quan' && (
            <ForecastView
              book={shown}
              preview={preview}
              setPreview={setPreview}
              onMove={move}
              openId={openId}
              onOpen={open}
            />
          )}
          {view === 'giao-dich' &&
            (app ? (
              <LedgerList book={shown} onOpen={open} />
            ) : (
              <LedgerView book={shown} openId={openId} onOpen={open} />
            ))}
          {view === 'cong-no' && <DebtView kind={debt} setKind={setDebt} book={shown} openId={openId} onOpen={open} />}
        </main>
      </div>
      {app && (
        <TabBar
          tabs={[
            { href: '#trang-chu', label: 'Trang chủ', Icon: HouseIcon, on: view === 'trang-chu' },
            ...SECTIONS.map(({ label, Icon, ids }) => ({
              href: `#${ids[0]}`,
              label,
              Icon,
              on: ids.includes(view),
              count: label === 'Bán hàng' ? todo.length : 0,
              onPress: fresher(ids[0]),
            })),
            { href: '#bao-cao', label: 'Báo cáo', Icon: PresentationChartIcon, on: view === 'bao-cao' },
          ]}
        />
      )}
      {app && order && (
        <OrderDetail
          key={order.id}
          {...orderProps(order)}
          onBack={() => {
            // Mở thẳng từ link thì chưa có màn trước để lùi về.
            if (origin.current) history.back()
            else location.hash = source.id
          }}
        />
      )}
      {adding && (
        <AddDialog
          kind={adding}
          owed={view === 'cong-no'}
          onClose={() => setAdding(null)}
          onSave={(v, isPlan) => {
            // Mở đúng thẻ chứa khoản vừa thêm.
            if (!v.done) setDebt(v.kind)
            change('Đã thêm khoản', {
              ...book,
              items: [
                ...book.items,
                {
                  ...v,
                  ...(isPlan && { from: planStart(book.items, v) }),
                  id: `u${Date.now()}`,
                },
              ],
            })
          }}
        />
      )}
      {opened &&
        (app ? (
          <ItemDetail
            key={`khoan-${opened.id}`}
            {...itemProps(opened)}
            split={sourcesOf(book)({ ...opened, source: undefined })}
            onSource={(source) => setBook(update(opened.id, { source }))}
            onDone={(source) => finish(opened, source)}
          />
        ) : (
          <ItemPanel
            key={`khoan-${opened.id}`}
            {...itemProps(opened)}
            onDone={() => finish(opened)}
            onPin={() => setBook(update(opened.id, { pinned: !opened.pinned }))}
          />
        ))}
      {product && (
        <ProductPanel
          key={`hang-${product.id}`}
          product={product}
          book={book}
          onClose={() => setOpenId(null)}
          onOpen={open}
          onTask={setTask}
          onMove={() => setStore({ kind: 'move', product: product.id })}
          onList={() => setListing({ product: product.id })}
        />
      )}
      {online && (
        <ChannelPanel
          key={`kenh-${online}`}
          channel={online}
          book={book}
          onClose={() => setOpenId(null)}
          onOpen={open}
          onSync={() => syncNow(online)}
          onSet={(patch) => setBook(setSync(book, online, patch))}
          onOrders={() => {
            setTab('all')
            setChannel(online)
            location.hash = 'don-hang'
          }}
        />
      )}
      {tin && (
        <MarketPanel
          key={`tin-${tin.id}`}
          listing={tin}
          book={book}
          onClose={() => setOpenId(null)}
          onOpen={open}
          onLink={(productId) =>
            save(productId ? 'Đã nối tin với kho' : 'Đã bỏ nối', {
              ...book,
              market: book.market.map((m) => (m.id === tin.id ? { ...m, productId } : m)),
            })
          }
        />
      )}
      {listing && (
        <ListingDialog
          book={book}
          product={listing.product}
          onClose={() => setListing(null)}
          onSave={(l) =>
            save({ live: 'Đã đăng lên web của shop', draft: 'Đã lưu nháp', hidden: 'Đã ẩn khỏi web' }[l.state], {
              ...book,
              listings: [l, ...book.listings.filter((x) => x.id !== l.id)],
            })
          }
        />
      )}
      {store?.kind === 'open' && (
        <ShiftDialog
          book={book}
          onClose={() => setStore(null)}
          onStart={(v) => {
            // Mở ca từ hộp Bán tại quầy thì hộp đó vẫn mở, đơn đang nhập còn nguyên.
            const next = startShift(book, v)
            notify(`Đã mở ${v.name.toLowerCase()}`, next)
            setBook(next)
            setStore(null)
          }}
        />
      )}
      {store?.kind === 'move' && (
        <TransferDialog
          book={book}
          product={store.product}
          variant={store.variant}
          onClose={() => setStore(null)}
          onSave={(qty, out) =>
            save(out ? 'Đã chuyển hàng ra cửa hàng' : 'Đã chuyển hàng về kho', transfer(book, qty, 'Chuyển hàng'))
          }
        />
      )}
      {ordering && (
        <OrderDialog
          book={book}
          counter={ordering.counter}
          customer={ordering.customer}
          onClose={() => setOrdering(null)}
          onShift={() => setStore({ kind: 'open' })}
          onSave={(v) => {
            const r = createOrder(book, { ...v, byOwner: v.channel === 'Cửa hàng' || undefined })
            save(
              v.deposit
                ? `Đã nhận cọc đơn ${r.order.code}`
                : v.pay
                  ? `Đã thu tiền đơn ${r.order.code}`
                  : `Đã tạo đơn ${r.order.code}`,
              r.book,
            )
            showOrder(r.order.code)
          }}
        />
      )}
      {asking && order && (
        <ReturnDialog ask={asking} order={order} book={book} onClose={() => setAsking(null)} onSave={save} />
      )}
      {task && (task.mode === 'in' || task.mode === 'count') && (
        <StockDialog
          book={book}
          mode={task.mode}
          product={task.product}
          supplier={task.mode === 'in' ? task.supplier : undefined}
          need={task.need}
          onClose={() => setTask(null)}
          onReceive={(r) => {
            const made = purchase(book, r)
            save(
              r.arrived ? `Đã nhập ${countOf(r.lines)} món vào kho` : `Đã đặt đơn nhập ${made.purchase.code}`,
              made.book,
            )
            if (!r.arrived) setOpenId(made.purchase.id)
          }}
          onCount={(a) => save('Đã lưu kiểm kho', recount(book, a))}
        />
      )}
      {task && (task.mode === 'new' || task.mode === 'edit') && (
        <ProductDialog
          product={task.mode === 'edit' ? book.products.find((p) => p.id === task.product) : undefined}
          products={book.products}
          onClose={() => setTask(null)}
          onSave={(p) => {
            save(task.mode === 'new' ? 'Đã thêm sản phẩm' : 'Đã lưu sản phẩm', {
              ...book,
              products: task.mode === 'new' ? [p, ...book.products] : book.products.map((x) => (x.id === p.id ? p : x)),
            })
            setOpenId(p.id)
          }}
        />
      )}
      {customer && (
        <CustomerPanel
          key="khach"
          customer={customer}
          book={book}
          onClose={() => setOpenId(null)}
          onOpen={open}
          onEdit={() => setPerson({ customer })}
          onOrder={() => setOrdering({ customer })}
          onRemind={remind}
          onNote={(note) =>
            save('Đã lưu ghi chú', {
              ...book,
              customers: book.customers.map((c) => (c.id === customer.id ? { ...c, note } : c)),
            })
          }
          onCopy={(text) => copy(text, 'Đã chép số điện thoại')}
        />
      )}
      {supplier && (
        <SupplierPanel
          key={`ncc-${supplier.id}`}
          supplier={supplier}
          book={book}
          onClose={() => setOpenId(null)}
          onOpen={open}
          onEdit={() => setVendor({ supplier })}
          onBuy={() => buy(supplier.id)}
        />
      )}
      {bought && (
        <PurchasePanel
          key={`nhap-${bought.id}`}
          purchase={bought}
          book={book}
          onClose={() => setOpenId(null)}
          onOpen={open}
          onReceive={(actual) => save(`Đã nhận hàng đơn ${bought.code}`, receivePurchase(book, bought.id, actual))}
          onCancel={() => save(`Đã huỷ đơn nhập ${bought.code}`, cancelPurchase(book, bought.id))}
        />
      )}
      {person && (
        <CustomerDialog
          customer={person.customer}
          names={book.customers.filter((c) => c.id !== person.customer?.id).map((c) => c.name)}
          onClose={() => setPerson(null)}
          onSave={(c) => {
            const old = person.customer
            // Đổi tên khách thì đổi cả trên đơn và khoản nợ để vẫn nối đúng.
            save(
              old ? 'Đã lưu khách hàng' : 'Đã thêm khách',
              old
                ? {
                    ...book,
                    customers: book.customers.map((x) => (x.id === c.id ? c : x)),
                    orders: book.orders.map((o) => (o.customerId === c.id ? { ...o, customer: c.name } : o)),
                    items: book.items.map((t) =>
                      t.category === TEAM && t.name === old.name ? { ...t, name: c.name } : t,
                    ),
                  }
                : { ...book, customers: [c, ...book.customers] },
            )
            setOpenId(c.id)
          }}
        />
      )}
      {vendor && (
        <SupplierDialog
          supplier={vendor.supplier}
          onClose={() => setVendor(null)}
          onSave={(x) => {
            save(vendor.supplier ? 'Đã lưu nhà cung cấp' : 'Đã thêm nhà cung cấp', {
              ...book,
              suppliers: vendor.supplier ? book.suppliers.map((y) => (y.id === x.id ? x : y)) : [...book.suppliers, x],
            })
            setOpenId(x.id)
          }}
        />
      )}
      {resetting && (
        <Confirm
          title="Khôi phục dữ liệu mẫu?"
          text="Mọi thứ bạn đã thêm hoặc sửa trên trình duyệt này sẽ bị thay bằng dữ liệu mẫu ban đầu."
          action="Khôi phục"
          onClose={() => setResetting(false)}
          onConfirm={() => {
            setResetting(false)
            forget()
            change('Đã khôi phục dữ liệu mẫu', sampleBook())
          }}
        />
      )}
      <QuickFind
        pages={VIEWS.map(({ id, label, Icon }) => ({
          label,
          Icon,
          run: () => {
            fresher(id)?.()
            setOpenId(null)
            location.hash = id
          },
        }))}
        actions={[
          { label: 'Tạo đơn', Icon: PlusIcon, run: newOrder },
          { label: 'Nhập hàng', Icon: PlusIcon, run: () => buy() },
        ]}
        open={finding}
        onOpenChange={setFinding}
        book={shown}
        current={viewing}
        first={narrow ? FOUND_FIRST[view] : undefined}
        onPick={open}
      />
      <Toaster theme={mode} position="bottom-center" mobileOffset={{ bottom: 84 }} />
    </AppMode>
  )
}
