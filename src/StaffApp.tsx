import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  BellIcon,
  CashRegisterIcon,
  GearSixIcon,
  LockKeyIcon,
  MagnifyingGlassIcon,
  PackageIcon,
  ReceiptIcon,
  SneakerIcon,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { AppMode, Dash, TabBar, useAppShell } from '@/components/mobile'
import { useNarrow } from './Panel'
import { StaffOrder } from './mobile/StaffOrder'
import { rank } from './QuickFind'
import { CloseShift, MyShift, OpenShift, OthersShift, PastShifts } from './MyShift'
import { PackPage, type PackTab, PackingView, packList } from './Packing'
import {
  type Cart,
  DropDialog,
  EMPTY_CART,
  type Paid,
  PaidDialog,
  SellView,
  VariantDialog,
  addLine,
  isStarted,
  sell,
} from './Sell'
import { SlipDialog, type SlipTask } from './Slip'
import { StaffOrdersView } from './StaffOrders'
import { StaffStockPanel, StaffStockView } from './StaffStock'
import { TransferDialog } from './Store'
import { SwapView, SwappedDialog, swappable } from './Swap'
import { type Book, dayAt, dong } from './data'
import { type Role, RoleMenu, type StaffView, staffOrderFromHash, staffViewFromHash } from './role'
import { type Product, STATUS, levels, setMissing, setStatus, swap, takeBack, totalOf, transfer } from './shop'
import { clock, closeShift, openShift, startShift } from './store'
import { keepCart, loadCart } from './kept'
import { THEMES, type Theme } from './theme'

const NAV: { id: StaffView; label: string; Icon: typeof LockKeyIcon }[] = [
  { id: 'quay', label: 'Bán hàng', Icon: CashRegisterIcon },
  { id: 'dong-goi', label: 'Đóng gói', Icon: PackageIcon },
  { id: 'tra-don', label: 'Tra đơn', Icon: ReceiptIcon },
  { id: 'ton-kho', label: 'Tồn kho', Icon: SneakerIcon },
  { id: 'ca-cua-toi', label: 'Ca của tôi', Icon: LockKeyIcon },
]
/** Link của chủ shop mở ở vai nhân viên: link một đơn thì mở đơn đó ở màn Tra đơn, màn khác thì về Bán tại quầy. */
const here = () => {
  const code = /^#don-hang-(VD\d+)$/.exec(location.hash)?.[1],
    denied = !!location.hash && !staffViewFromHash() && !code
  if (!staffViewFromHash()) history.replaceState(history.state, '', code ? `#tra-don-${code}` : '#quay')
  return { view: staffViewFromHash() ?? 'quay', code: staffOrderFromHash(), denied }
}

type Props = {
  me: string
  book: Book
  theme: Theme
  onTheme: (t: Theme) => void
  onRole: (r: Role) => void
  /** `text` trống thì không hiện thông báo, `undo` là có nút Hoàn tác */ onSave: (
    text: string,
    next: Book,
    undo?: boolean,
  ) => void
}

/** Giao diện nhân viên: bán tại quầy, đóng gói, tra tồn, ca của mình. Không có doanh thu tổng, giá vốn hay nhà cung cấp. */
export function StaffApp({ me, book, theme, onTheme, onRole, onSave }: Props) {
  const app = useNarrow()
  useAppShell(app)
  const [place, setPlace] = useState(here),
    { view, code } = place
  const [cart, setCart] = useState<Cart>(() => loadCart(me, book))
  useEffect(() => keepCart(me, cart), [me, cart])
  /** Việc làm tiếp sau khi đồng ý bỏ đơn đang nhập. */
  const [dropping, setDropping] = useState<{ then?: () => void } | null>(null)
  const [paid, setPaid] = useState<Paid | null>(null)
  const [slip, setSlip] = useState<SlipTask | null>(null)
  /** vừa đổi trả xong, hỏi có in phiếu không */ const [swapped, setSwapped] = useState<SlipTask | null>(null)
  const [tab, setTab] = useState<PackTab>('ready')
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState<Product | null>(null)
  const [moving, setMoving] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const [finding, setFinding] = useState(false)
  /** Đơn mở sẵn ở màn đổi trả; `n` tăng để màn đó bắt đầu lại từ đầu sau mỗi lần xong. */
  const [swapping, setSwapping] = useState<{ code?: string; n: number }>({ n: 0 })
  /** đã đi qua màn khác trong web, nên có chỗ để lùi về */ const moved = useRef(false)

  useEffect(() => {
    const go = () => {
      moved.current = true
      setPlace(here())
      setOpenId(null)
    }
    addEventListener('hashchange', go)
    return () => removeEventListener('hashchange', go)
  }, [])
  useEffect(() => {
    if (place.denied) toast('Màn đó chỉ dành cho chủ shop', { id: 'status' })
  }, [place])
  useLayoutEffect(() => {
    scrollTo(0, 0)
    // Trên điện thoại trang đơn phủ lên danh sách, danh sách giữ nguyên chỗ đang cuộn.
  }, [view, app ? null : code])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        if (!document.querySelector('[role=dialog]')) setFinding(true)
      }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  const open = openShift(book),
    mine = open?.staff === me ? open : undefined,
    { ready, stuck } = packList(book)
  const order = code ? book.orders.find((o) => o.code === code) : undefined,
    product = view === 'ton-kho' ? book.products.find((p) => p.id === openId) : undefined
  const title = order
    ? `Đơn ${order.code}`
    : view === 'doi-tra'
      ? 'Đổi, trả hàng'
      : NAV.find((n) => n.id === view)!.label
  useEffect(() => {
    document.title = `${title} | Vơi Đầy`
  }, [title])
  const go = (id: string) => {
    location.hash = id
  }
  /** Mở thẳng từ link thì chưa có màn trước để lùi về. */
  const goBack = (id: string) => (moved.current ? history.back() : go(id))
  const startSwap = (code: string) => {
    setSwapping({ code, n: swapping.n + 1 })
    go('doi-tra')
  }
  /** Việc làm mất giỏ hàng thì hỏi lại trước. */
  const leave = (then: () => void) => (isStarted(cart) ? setDropping({ then }) : then())
  const pay = () => {
    const made = sell(book, cart)
    onSave('', made.book)
    setPaid({ order: made.order, given: cart.pay === 'cash' ? cart.given : 0 })
    setCart(EMPTY_CART)
  }
  const start = (
    <OpenShift
      me={me}
      book={book}
      onStart={(v) => {
        onSave(`Đã mở ${v.name.toLowerCase()}`, startShift(book, v))
        go('quay')
      }}
    />
  )
  const counter = !!mine || view === 'ton-kho' || view === 'dong-goi' || view === 'tra-don'

  const waiting = ready.length + stuck.length
  const themes = (
    <>
      <DropdownMenuLabel>Giao diện</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={theme} onValueChange={(v) => onTheme(v as Theme)}>
        {Object.entries(THEMES).map(([k, label]) => (
          <DropdownMenuRadioItem key={k} value={k}>
            {label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </>
  )
  const roles = (
    <RoleMenu role={me} book={book} onRole={(r) => leave(() => onRole(r))} settings={app ? themes : undefined} />
  )
  const orderProps = order && {
    order,
    book,
    onSwap: swappable(order) ? () => startSwap(order.code) : undefined,
    onPrint: () => setSlip({ kind: 'parcel', order }),
    onSend: () => {
      onSave(`Đã giao đơn ${order.code} cho vận chuyển`, setStatus(book, order.id, 'ship'))
      go('dong-goi')
    },
    onMissing: (list: string[]) => {
      const next = setMissing(book, order.id, list),
        short = !!next.orders.find((o) => o.id === order.id)?.missing
      onSave(
        !list.length
          ? 'Đã gỡ báo thiếu hàng'
          : short
            ? `Đã báo thiếu hàng đơn ${order.code}`
            : 'Đã báo kho không có, lấy ở cửa hàng cho đơn này',
        next,
      )
      if (short) go('dong-goi')
    },
  }

  return (
    <AppMode value={app}>
      <div className="app staff" data-panel={product ? '' : undefined}>
        {!app && (
          <header className="rail">
            <a className="brand" href="#quay">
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
              {NAV.map(({ id, label, Icon }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  aria-current={view === id || (id === 'quay' && view === 'doi-tra') ? 'page' : undefined}
                >
                  <Icon width="16" height="16" />
                  {label}
                  {id === 'dong-goi' && ready.length + stuck.length > 0 && (
                    <small aria-label={`${ready.length + stuck.length} đơn chờ đóng gói`}>
                      {ready.length + stuck.length}
                    </small>
                  )}
                </a>
              ))}
            </nav>
            <div className="pins">
              <h2>Ca đang mở</h2>
              <p>{open ? `${open.name} của ${open.staff}, từ ${open.from}` : 'Chưa mở ca'}</p>
            </div>
          </header>
        )}
        <main>
          <div className="topbar">
            {app ? (
              <>
                {roles}
                {view === 'dong-goi' || view === 'ca-cua-toi' ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="tool ml-auto size-11"
                    aria-label="Tìm đơn, sản phẩm"
                    onClick={() => setFinding(true)}
                  >
                    <MagnifyingGlassIcon size={17} />
                  </Button>
                ) : (
                  <span className="ml-auto" />
                )}
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  className="search mr-auto -ml-3 text-sm font-medium max-[860px]:h-11"
                  aria-label="Tìm đơn, sản phẩm"
                  onClick={() => setFinding(true)}
                >
                  <MagnifyingGlassIcon size={15} />
                  {/* Màn bán hàng đã có ô tìm sản phẩm ngay bên dưới, nên ở đây chỉ còn phím tắt. */}
                  {view === 'quay' ? (
                    <kbd className="findkey max-[560px]:hidden">Ctrl K</kbd>
                  ) : (
                    <span className="max-[560px]:hidden">Tìm đơn, sản phẩm</span>
                  )}
                </Button>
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
                  <DropdownMenuContent align="end">{themes}</DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="tool max-[860px]:size-11"
                  aria-label={`Thông báo, ${ready.length + stuck.length} đơn chờ đóng gói`}
                >
                  <BellIcon size={17} />
                  {ready.length + stuck.length > 0 && <i />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {app && <DropdownMenuLabel className="m-menu-title">Thông báo</DropdownMenuLabel>}
                {ready.length > 0 && (
                  <DropdownMenuItem
                    onSelect={() => {
                      setTab('ready')
                      go('dong-goi')
                    }}
                  >
                    {ready.length} đơn đóng gói được ngay
                  </DropdownMenuItem>
                )}
                {stuck.length > 0 && (
                  <DropdownMenuItem
                    onSelect={() => {
                      setTab('stuck')
                      go('dong-goi')
                    }}
                  >
                    {stuck.length} đơn thiếu hàng
                  </DropdownMenuItem>
                )}
                {!ready.length && !stuck.length && <DropdownMenuLabel>Không có việc nào cần chú ý</DropdownMenuLabel>}
              </DropdownMenuContent>
            </DropdownMenu>
            {!app && roles}
            {app && view === 'ca-cua-toi' && mine && (
              <Button className="add h-10 text-sm font-medium" onClick={() => leave(() => setClosing(true))}>
                Chốt ca
              </Button>
            )}
          </div>
          {!counter &&
            (open ? (
              <OthersShift shift={open} packing={ready.length} onSwitch={() => leave(() => onRole(open.staff))} />
            ) : (
              start
            ))}
          {view === 'quay' && mine && (
            <SellView
              book={book}
              cart={cart}
              setCart={setCart}
              onPay={pay}
              onDrop={() => setDropping({})}
              onScan={() => {
                setPaid(null)
                setSlip(null)
                setDropping(null)
                setFinding(false)
              }}
            />
          )}
          {view === 'doi-tra' && mine && (
            <SwapView
              onBack={() => goBack('quay')}
              key={`${swapping.code}${swapping.n}`}
              book={book}
              code={swapping.code}
              onDone={(r) => {
                const back = r.order.lines
                    .filter((l) => r.back[l.variant])
                    .map((l) => ({ ...l, qty: Math.min(l.qty, r.back[l.variant]) })),
                  note = {
                    from: r.order.code,
                    back,
                    fresh: r.lines,
                    more: totalOf(r.lines) - totalOf(back),
                    by: r.by,
                    reason: r.reason,
                  }
                if (r.lines.length) {
                  const made = swap(book, r.order.id, r.back, r.lines, r.reason, r.broken, r.by)
                  onSave(`Đã đổi hàng, đơn mới ${made.order.code}`, made.book)
                  setSwapped({ kind: 'swap', order: made.order, swap: note, by: me })
                } else {
                  const by = r.by === 'bank' && r.order.pay === 'cash' ? 'bank' : undefined
                  onSave(`Đã trả tiền đơn ${r.order.code}`, takeBack(book, r.order.id, r.back, r.reason, r.broken, by))
                  setSwapped({
                    kind: 'swap',
                    order: { ...r.order, date: dayAt(0), at: clock() },
                    swap: note,
                    by: me,
                  })
                }
                setSwapping({ n: swapping.n + 1 })
              }}
            />
          )}
          {view === 'dong-goi' && (
            <div hidden={!!order && !app}>
              <PackingView book={book} tab={tab} setTab={setTab} onOpen={(c) => go(`dong-goi-${c}`)} />
            </div>
          )}
          {view === 'tra-don' && (
            <div hidden={!!order && !app}>
              <StaffOrdersView book={book} onOpen={(c) => go(`tra-don-${c}`)} />
            </div>
          )}
          {order && orderProps && !app && (
            <PackPage
              key={order.id}
              {...orderProps}
              from={
                view === 'tra-don' ? { href: '#tra-don', label: 'Tra đơn' } : { href: '#dong-goi', label: 'Đóng gói' }
              }
            />
          )}
          {view === 'ton-kho' && <StaffStockView book={book} openId={openId} onOpen={setOpenId} />}
          {view === 'ca-cua-toi' && (
            <Dash>
              {mine && <MyShift shift={mine} book={book} onClose={() => leave(() => setClosing(true))} />}
              <PastShifts me={me} book={book} />
            </Dash>
          )}
        </main>
      </div>
      {app && (
        <TabBar
          tabs={NAV.map(({ id, label, Icon }) => ({
            href: `#${id}`,
            label,
            Icon,
            on: view === id || (id === 'quay' && view === 'doi-tra'),
            count: id === 'dong-goi' ? waiting : 0,
            locked: id !== 'quay' || mine ? undefined : open ? `${open.staff} đang đứng ca` : 'cần mở ca trước',
          }))}
        />
      )}
      {app && order && orderProps && (
        <StaffOrder key={order.id} {...orderProps} onBack={() => goBack(view === 'tra-don' ? 'tra-don' : 'dong-goi')} />
      )}
      {product && (
        <StaffStockPanel
          key={product.id}
          product={product}
          book={book}
          canSell={!!mine}
          onClose={() => setOpenId(null)}
          onAdd={() => setAdding(product)}
          onMove={() => setMoving(product.id)}
        />
      )}
      {adding && (
        <VariantDialog
          book={book}
          all={levels(book)}
          product={adding}
          lines={cart.lines}
          onClose={() => setAdding(null)}
          onPick={(p, v, n) => {
            setCart({ ...cart, lines: addLine(cart.lines, p, v, n) })
            setAdding(null)
            go('quay')
          }}
        />
      )}
      {moving && (
        <TransferDialog
          book={book}
          product={moving}
          onClose={() => setMoving(null)}
          onSave={(qty, out) => {
            onSave(out ? 'Đã chuyển hàng ra cửa hàng' : 'Đã chuyển hàng về kho', transfer(book, qty, 'Chuyển hàng'))
            setMoving(null)
          }}
        />
      )}
      {closing && mine && (
        <CloseShift
          shift={mine}
          book={book}
          onClose={() => setClosing(false)}
          onFinish={(v) => {
            onSave('Đã chốt ca', closeShift(book, mine.id, v), false)
            setClosing(false)
          }}
        />
      )}
      {paid && !slip && (
        <PaidDialog paid={paid} onPrint={() => setSlip({ kind: 'bill', ...paid })} onNext={() => setPaid(null)} />
      )}
      {swapped && !slip && (
        <SwappedDialog task={swapped} onPrint={() => setSlip(swapped)} onClose={() => setSwapped(null)} />
      )}
      {slip && <SlipDialog book={book} task={slip} onClose={() => setSlip(null)} />}
      {dropping && (
        <DropDialog
          cart={cart}
          onStay={() => setDropping(null)}
          onDrop={() => {
            setCart(EMPTY_CART)
            setDropping(null)
            dropping.then?.()
          }}
        />
      )}
      <StaffFind
        open={finding}
        onOpenChange={setFinding}
        book={book}
        onProduct={(id) => {
          go('ton-kho')
          setTimeout(() => setOpenId(id))
        }}
        onOrder={(c) => go(`tra-don-${c}`)}
        onSwap={startSwap}
      />
    </AppMode>
  )
}

/** Tìm nhanh của nhân viên: sản phẩm, đơn trên mạng và đơn bán tại quầy gần đây. */
function StaffFind({
  open,
  onOpenChange,
  book,
  onProduct,
  onOrder,
  onSwap,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  book: Book
  onProduct: (id: string) => void
  onOrder: (code: string) => void
  onSwap: (code: string) => void
}) {
  const [query, setQuery] = useState('')
  const some = <T,>(list: T[]) => (query.trim() ? list : list.slice(0, 5)),
    run = (fn: () => void) => () => {
      onOpenChange(false)
      setQuery('')
      fn()
    }
  const online = book.orders.filter((o) => o.channel !== 'Cửa hàng'),
    store = book.orders.filter(swappable)
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Tìm nhanh"
      description="Tìm sản phẩm hoặc đơn hàng"
      showCloseButton={false}
      filter={rank}
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Tìm đơn, sản phẩm, khách"
        className="text-base"
      />
      <CommandList className="max-h-[min(420px,60dvh)]">
        <CommandEmpty>Không tìm thấy gì. Thử mã đơn, tên khách hoặc tên sản phẩm.</CommandEmpty>
        <CommandGroup heading="Sản phẩm">
          {some(book.products).map((p) => (
            <CommandItem key={p.id} value={`${p.name} ${p.sku} ${p.id}`} onSelect={run(() => onProduct(p.id))}>
              <span className="w-16 shrink-0 text-muted-foreground">{p.sku}</span>
              {p.name}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Đơn giao hàng">
          {some(online).map((o) => (
            <CommandItem
              key={o.id}
              value={`${o.code} ${o.customer} ${o.channel}`}
              onSelect={run(() => onOrder(o.code))}
            >
              <span className="w-16 shrink-0 text-muted-foreground">{o.code}</span>
              {o.customer}
              <CommandShortcut className="text-sm tracking-normal">{STATUS[o.status].label}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Đơn bán tại quầy, mở để đổi trả">
          {some(store).map((o) => (
            <CommandItem key={o.id} value={`${o.code} ${o.customer}`} onSelect={run(() => onSwap(o.code))}>
              <span className="w-16 shrink-0 text-muted-foreground">{o.code}</span>
              {o.customer}
              <CommandShortcut className="text-sm tracking-normal">{dong(totalOf(o.lines))}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}
