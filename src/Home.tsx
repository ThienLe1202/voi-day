import { type ReactNode, useEffect, useRef, useState } from 'react'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Cell, Dash, ListGroup, QuickActions, ScreenHead, useApp } from '@/components/mobile'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SalesPlot, salesByDay } from './Bars'
import { Figure, Short } from './Figure'
import { Thumb } from './Products'
import type { OrderTab } from './Orders'
import { type Phrase, Weighted } from './views'
import {
  type Health,
  type Level,
  type Product,
  type Variant,
  CHANNELS,
  daysLeft,
  levels,
  shortOrders,
  variantHealth,
} from './shop'
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ChartLineIcon,
  DotsThreeVerticalIcon,
  DownloadSimpleIcon,
  InfoIcon,
  MinusIcon,
  PackageIcon,
  PlusIcon,
  ShieldCheckIcon,
  ShieldWarningIcon,
  SlidersHorizontalIcon,
  TableIcon,
} from '@phosphor-icons/react'
import {
  type Book,
  type Item,
  type Kind,
  SAFE,
  balance,
  byDate,
  dayAt,
  dueSoon,
  forecast,
  heldItems,
  history,
  isDebt,
  lowestDay,
  millions,
  net,
  nextBig,
  offsetOf,
  shortDate,
  signedMillions,
  sum,
} from './data'
import { ChannelIcon, SyncBadge } from './Channels'
import { ONLINE, gapsOf, lostTodo, measure } from './channels'
import { openShift, shiftStats } from './store'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

function Figures({
  book,
  low,
  onHeld,
  onDebt,
}: {
  book: Book
  /** ngày quỹ xuống dưới mức an toàn, nếu có */ low: { date: string; left: number } | null
  onHeld: () => void
  onDebt: (kind: Kind) => void
}) {
  const [before, today] = salesByDay(book, 2),
    ratio = before.total ? today.total / before.total - 1 : null,
    percent = Math.round(Math.abs(ratio ?? 0) * 100)
  const held = heldItems(book),
    next = held.find((t) => offsetOf(t.date) >= 0)
  const owed = book.items.filter((t) => !t.done && t.kind === 'out'),
    due = dueSoon(owed),
    big = nextBig(owed),
    late = owed.filter((t) => offsetOf(t.date) < 0)
  return (
    <section className="figures" aria-label="Số tiền chính">
      <Figure
        label="Doanh thu hôm nay"
        n={today.total}
        note={`${today.count} đơn, ${
          ratio === null
            ? 'hôm qua chưa bán được'
            : percent
              ? `${ratio > 0 ? 'hơn' : 'kém'} hôm qua ${percent}%`
              : 'bằng hôm qua'
        }`}
        onOpen={() => {
          location.hash = 'bao-cao'
        }}
      />
      <Figure
        label="Quỹ hiện có"
        n={balance(book)}
        note={
          low
            ? `Ngày ${low.date} ${low.left < 0 ? 'sẽ thiếu' : 'chỉ còn'} ${millions(Math.abs(low.left))}`
            : 'Đủ dùng trong 30 ngày tới'
        }
        alert={!!low}
        onOpen={() => {
          location.hash = 'tong-quan'
        }}
      />
      <Figure
        label="Tiền chưa về túi"
        n={sum(held)}
        note={
          next
            ? `Lần tới ${shortDate(next.date)}, ${millions(next.amount)}`
            : held.length
              ? 'Đã quá ngày đối soát'
              : 'Các kênh đã trả hết'
        }
        onOpen={onHeld}
      />
      <Figure
        label="Sắp phải trả"
        n={sum(due)}
        note={
          late.length
            ? `${due.length} khoản trong 7 ngày, ${millions(sum(late))} quá hạn`
            : due.length
              ? `${due.length} khoản trong 7 ngày tới`
              : 'Không có khoản nào trong 7 ngày tới'
        }
        ahead={big && `Khoản lớn ${shortDate(big.date)}, ${millions(big.amount)}`}
        alert={late.length > 0}
        onOpen={() => onDebt('out')}
      />
    </section>
  )
}

const CARDS = {
  sales: 'Doanh thu 14 ngày',
  todo: 'Tình trạng đơn',
  compare: 'So sánh kênh bán',
  store: 'Cửa hàng hôm nay',
  stock: 'Cần nhập thêm',
  balance: 'Quỹ theo ngày',
  channels: 'Tiền chưa về túi theo kênh',
  out: 'Phải trả',
  in: 'Phải thu',
  months: 'Thu chi trong tháng',
}
type CardId = keyof typeof CARDS
const KEY = 'voi-day-home-3'
const EXTRA: CardId[] = ['channels', 'out', 'in', 'months']
const loadHidden = (): CardId[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return Array.isArray(v) ? v : EXTRA
  } catch {
    return EXTRA
  }
}

type Props = {
  book: Book
  onOpen: (id: string) => void
  onAdd: (kind: Kind) => void
  onDebt: (kind: Kind) => void
  /** mở chi tiết tiền các kênh còn giữ */ onHeld: () => void
  /** mở danh sách mã cần mang ra cửa hàng */ onBring: () => void
  onOrders: (t: OrderTab) => void
  onNewOrder: () => void
  onReceive: (product: string) => void
  onSell: () => void
  onMove: (product: string, variant: string) => void
}

export function HomeView({
  onSell,
  onMove,
  book,
  onOpen,
  onAdd,
  onDebt,
  onHeld,
  onBring,
  onOrders,
  onNewOrder,
  onReceive,
}: Props) {
  const app = useApp()
  const [hidden, setHidden] = useState(loadHidden)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(hidden))
    } catch {
      /* không lưu được thì vẫn dùng bình thường */
    }
  }, [hidden])
  const show = (id: CardId) => !hidden.includes(id)
  const curve = forecast(book),
    low = lowestDay(curve),
    danger = curve[low] < SAFE,
    date = shortDate(dayAt(low))
  const all = levels(book),
    late = sum(book.items.filter((t) => isDebt(t) && t.kind === 'in' && offsetOf(t.date) < 0))
  const waiting = book.orders.filter((o) => o.status === 'new' || o.status === 'pack'),
    lacking = shortOrders(book, all).size
  const off = new Set(
    lostTodo(book)
      .filter((x) => x.turnOff)
      .map((x) => x.variant),
  ).size
  const wrong = ONLINE.map((c) => ({ c, n: gapsOf(book, c, all).filter((g) => g.over).length })).filter((x) => x.n)
  const restock = book.products
    .flatMap((p) => p.variants.map((v) => ({ p, v, l: all[v.id], h: variantHealth(p, all[v.id]) })))
    .filter((x) => x.h !== 'ok')
    .sort((x, y) => (daysLeft(x.l) ?? 999) - (daysLeft(y.l) ?? 999) || x.l.free - y.l.free)

  /** `calm` là dòng báo không có gì phải làm, trên điện thoại không hiện. */
  const todo: { text: string; href?: string; onPress?: () => void; calm?: boolean }[] = [
    {
      text: lacking ? `${lacking} đơn đang chờ bị thiếu hàng trong kho` : 'Mọi đơn đang chờ đều đủ hàng',
      onPress: () => onOrders(lacking ? 'short' : 'new'),
      calm: !lacking,
    },
    ...(off ? [{ text: `${off} phân loại cần tắt trên sàn vì không tìm thấy hàng`, href: '#kenh-ban' }] : []),
    ...wrong.map(({ c, n }) => ({
      text: `${c} đang hiện nhiều hơn số còn bán được ở ${n} phân loại`,
      href: '#kenh-ban',
    })),
    {
      text: danger
        ? `Ngày ${date} quỹ chỉ còn ${millions(curve[low])}, dưới mức an toàn ${millions(SAFE)}`
        : 'Quỹ đủ dùng trong 30 ngày tới',
      href: '#tong-quan',
      calm: !danger,
    },
    ...(late ? [{ text: `${millions(late)} đang quá hạn thu`, onPress: () => onDebt('in') }] : []),
  ]
  const greeting: Phrase = [
    [4, 'Hôm nay có'],
    [1, String(waiting.length)],
    [3, 'đơn'],
    [4, 'cần'],
    [2, 'xử\u00a0lý,'],
    [1, String(restock.length)],
    [3, 'phân loại'],
    [4, 'cần'],
    [2, 'nhập'],
  ]
  const summary = waiting.length || restock.length ? <Weighted parts={greeting} /> : 'Hôm nay không có việc tồn đọng'
  const receive = () => onReceive(restock[0]?.p.id ?? book.products[0].id)
  const picker = (trigger: ReactNode) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Hiện trên trang chủ</DropdownMenuLabel>
        {(Object.keys(CARDS) as CardId[]).map((id) => (
          <DropdownMenuCheckboxItem
            key={id}
            checked={show(id)}
            onSelect={(e) => e.preventDefault()}
            onCheckedChange={(on) => setHidden(on ? hidden.filter((x) => x !== id) : [...hidden, id])}
          >
            {CARDS[id]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
  const figures = (
    <Figures book={book} low={danger ? { date, left: curve[low] } : null} onHeld={onHeld} onDebt={onDebt} />
  )
  const urgent = todo.filter((t) => !t.calm)
  const cards = (
    <>
      <div className="tiles">
        {show('sales') && <SalesCard book={book} />}
        {show('todo') && <TodoCard book={book} onOrders={onOrders} onNew={onNewOrder} />}
        {show('compare') && <CompareCard book={book} />}
        {show('store') && <StoreCard book={book} onSell={onSell} onMove={onMove} onBring={onBring} />}
        {show('stock') && (
          <StockCard rows={restock.slice(0, 5)} more={restock.length - 5} onOpen={onOpen} onReceive={onReceive} />
        )}
        {show('balance') && <BalanceCard book={book} danger={danger} />}
        {show('channels') && <ChannelCard book={book} onAdd={() => onAdd('in')} onDebt={onDebt} onHeld={onHeld} />}
        {show('out') && <DebtCard book={book} kind="out" onAdd={onAdd} onDebt={onDebt} onOpen={onOpen} />}
        {show('in') && <DebtCard book={book} kind="in" onAdd={onAdd} onDebt={onDebt} onOpen={onOpen} />}
      </div>
      {show('months') && <Months book={book} />}
    </>
  )

  if (app)
    return (
      <Dash>
        <div className="home">
          <ScreenHead title={summary} />
          <QuickActions
            items={[
              { label: 'Nhập hàng', icon: <DownloadSimpleIcon size={22} />, onPress: receive },
              { label: 'Ghi thu', icon: <PlusIcon size={22} />, onPress: () => onAdd('in') },
              { label: 'Ghi chi', icon: <MinusIcon size={22} />, onPress: () => onAdd('out') },
            ]}
            end={picker(
              <button type="button">
                <span>
                  <SlidersHorizontalIcon size={22} />
                </span>
                Tuỳ chỉnh
              </button>,
            )}
          />
          {urgent.length > 0 && (
            <ListGroup card title="Cần chú ý">
              {urgent.map(({ text, href, onPress }) => (
                <Cell key={text} title={text} href={href} onPress={onPress} chevron />
              ))}
            </ListGroup>
          )}
          {figures}
          {cards}
        </div>
      </Dash>
    )

  return (
    <div className="home">
      <section className="banner">
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <span>
            {summary}
            <InfoIcon size={15} />
          </span>
          <span className="more">
            {expanded ? 'Thu gọn' : 'Xem'}
            <CaretDownIcon size={14} />
          </span>
        </button>
        {expanded && (
          <ul>
            {todo.map(({ text, href, onPress }) => (
              <li key={text}>
                {href ? (
                  <a href={href}>
                    {text}
                    <CaretRightIcon size={14} />
                  </a>
                ) : (
                  <button onClick={onPress}>
                    {text}
                    <CaretRightIcon size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <h1>Chào Sân Nhà Sport</h1>
      <div className="quick">
        <Button size="lg" onClick={onNewOrder}>
          <PackageIcon size={14} />
          Tạo đơn
        </Button>
        <Button variant="secondary" size="lg" onClick={receive}>
          <DownloadSimpleIcon size={14} />
          Nhập hàng
        </Button>
        <Button variant="secondary" size="lg" onClick={() => onAdd('in')}>
          <PlusIcon size={14} />
          Ghi thu
        </Button>
        <Button variant="secondary" size="lg" onClick={() => onAdd('out')}>
          <MinusIcon size={14} />
          Ghi chi
        </Button>
        {picker(
          <Button variant="ghost" size="lg" className="-mr-1 ml-auto max-[560px]:ml-0">
            <DotsThreeVerticalIcon />
            Tuỳ chỉnh
          </Button>,
        )}
      </div>
      {figures}
      {cards}
    </div>
  )
}

const Tile = ({
  title,
  onAdd,
  addLabel,
  menu,
  onMore,
  children,
}: {
  title: string
  onAdd: () => void
  addLabel: string
  menu: ReactNode
  /** mở màn đầy đủ; trên điện thoại nút này thay cho nút thêm và menu */ onMore: () => void
  children: ReactNode
}) => {
  const app = useApp()
  return (
    <section className="tile">
      <header>
        <h2>{title}</h2>
        {app ? (
          <button type="button" className="m-text" aria-label={`Xem ${title}`} onClick={onMore}>
            Xem
          </button>
        ) : (
          <>
            <Button variant="secondary" size="icon" aria-label={addLabel} onClick={onAdd}>
              <PlusIcon size={16} />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={`Thêm lựa chọn cho ${title}`}>
                  <DotsThreeVerticalIcon size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">{menu}</DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </header>
      {children}
    </section>
  )
}

type Restock = { p: Product; v: Variant; l: Level; h: Health }

/** Doanh thu từng ngày trong 14 ngày, tính theo ngày đặt và bỏ đơn huỷ, đơn hoàn. */
function SalesCard({ book }: { book: Book }) {
  const all = measure(
    book,
    book.orders.filter((o) => -offsetOf(o.date) < 14),
  )
  return (
    <section className="tile fund">
      <div className="top">
        <h2>Doanh thu 14 ngày qua</h2>
      </div>
      <SalesPlot days={salesByDay(book, 14)} />
      <dl className="cells">
        {(
          [
            ['Doanh thu', all.revenue],
            ['Phí kênh', all.fee],
            ['Lãi gộp sau phí', all.profit],
          ] as const
        ).map(([k, n]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>
              <Short n={n} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="under">Lãi gộp sau phí đã trừ giá vốn {millions(all.cost)}.</p>
    </section>
  )
}

function TodoCard({ book, onOrders, onNew }: { book: Book; onOrders: (t: OrderTab) => void; onNew: () => void }) {
  const n = (s: OrderTab) => book.orders.filter((o) => o.status === s)
  const rows: [OrderTab, string, string][] = [
    ['new', 'Chờ xác nhận', 'Kiểm tra rồi xác nhận với khách'],
    ['pack', 'Chờ đóng gói', 'Đóng gói và giao cho vận chuyển'],
    ['ship', 'Đang giao', 'Chờ khách nhận hàng'],
    ['back', 'Đang hoàn về', 'Nhận lại hàng rồi kiểm tra tình trạng'],
  ]
  return (
    <Tile
      title="Tình trạng đơn"
      onMore={() => onOrders('all')}
      addLabel="Tạo đơn"
      onAdd={onNew}
      menu={<DropdownMenuItem onSelect={() => onOrders('all')}>Mở mọi đơn hàng</DropdownMenuItem>}
    >
      <ul className="channels tall">
        {rows.map(([s, label, note]) => (
          <li key={s}>
            <button onClick={() => onOrders(s)}>
              <span>
                {label}
                <small>{note}</small>
              </span>
              <b>{n(s).length}</b>
              <CaretRightIcon size={14} />
            </button>
          </li>
        ))}
      </ul>
    </Tile>
  )
}

/** Doanh thu 14 ngày của bốn kênh đặt cạnh nhau. */
function CompareCard({ book }: { book: Book }) {
  const recent = book.orders.filter((o) => -offsetOf(o.date) < 14),
    all = levels(book)
  const rows = CHANNELS.map((c) => ({
    c,
    ...measure(
      book,
      recent.filter((o) => o.channel === c),
    ),
  })).sort((x, y) => y.revenue - x.revenue)
  return (
    <section className="tile">
      <header>
        <h2>Kênh bán, 14 ngày qua</h2>
        <Button asChild variant="link" className="px-0 text-sm font-medium has-[>svg]:px-0">
          <a href="#kenh-ban">
            Xem
            <CaretRightIcon size={14} className="max-[860px]:hidden" />
          </a>
        </Button>
      </header>
      <ul className="compare">
        {rows.map((r) => {
          const gaps = r.c === 'Cửa hàng' ? [] : gapsOf(book, r.c, all)
          return (
            <li key={r.c}>
              <div>
                <ChannelIcon c={r.c} />
                <span>{r.c}</span>
                {r.c !== 'Cửa hàng' && gaps.length > 0 && <SyncBadge sync={book.sync[r.c]} gaps={gaps} />}
                <b>
                  <Short n={r.revenue} />
                </b>
              </div>
              <span className="meter">
                <i style={{ width: `${(r.revenue / rows[0].revenue) * 100}%` }} />
              </span>
              <small>
                {r.count} đơn, lãi gộp sau phí <span className="money">{millions(r.profit)}</span>
              </small>
            </li>
          )
        })}
      </ul>
      <p className="under">Số đã làm tròn, tổng doanh thu tính từ số gốc.</p>
    </section>
  )
}

function StoreCard({
  book,
  onSell,
  onMove,
  onBring,
}: {
  book: Book
  onSell: () => void
  /** mở danh sách mọi mã cần mang ra cửa hàng */ onBring: () => void
  onMove: (product: string, variant: string) => void
}) {
  const all = levels(book),
    shift = openShift(book),
    t = shift && shiftStats(book, shift),
    today = measure(
      book,
      book.orders.filter((o) => o.channel === 'Cửa hàng' && !offsetOf(o.date)),
    )
  const gone = book.products.flatMap((p) =>
    p.variants.filter((v) => !all[v.id].shop && all[v.id].on > all[v.id].held).map((v) => ({ p, v })),
  )
  return (
    <Tile
      title="Cửa hàng hôm nay"
      onMore={() => (location.hash = 'cua-hang')}
      addLabel="Bán tại quầy"
      onAdd={onSell}
      menu={
        <DropdownMenuItem
          onSelect={() => {
            location.hash = 'cua-hang'
          }}
        >
          Mở trang Cửa hàng
        </DropdownMenuItem>
      }
    >
      <dl className="cells">
        <div>
          <dt>Doanh thu</dt>
          <dd>
            <Short n={today.revenue} />
          </dd>
        </div>
        <div>
          <dt>Số đơn</dt>
          <dd>{today.count}</dd>
        </div>
        <div>
          <dt>{shift ? shift.name : 'Ca bán'}</dt>
          <dd>{shift ? shift.staff : 'Chưa mở'}</dd>
        </div>
      </dl>
      <ul className="channels">
        <li>
          <button
            onClick={() => {
              location.hash = 'cua-hang'
            }}
          >
            <span>
              Tiền mặt trong két<small>Tiền lẻ đầu ca cộng khách trả tiền mặt</small>
            </span>
            <b className="money">{t ? millions(t.expected) : '-'}</b>
          </button>
        </li>
        {gone.slice(0, 2).map(({ p, v }) => (
          <li key={v.id}>
            <button onClick={() => onMove(p.id, v.id)}>
              <span>
                {p.name}
                <small>
                  {v.name}, cửa hàng hết, kho còn {all[v.id].on}
                </small>
              </span>
              <b className="max-[860px]:text-brand">Chuyển ra</b>
            </button>
          </li>
        ))}
      </ul>
      {gone.length > 2 && (
        <Button variant="link" className="rest w-fit px-0 text-sm font-medium has-[>svg]:px-0" onClick={onBring}>
          Xem {gone.length - 2} mã khác cần mang ra
          <CaretRightIcon size={14} />
        </Button>
      )}
    </Tile>
  )
}

function StockCard({
  rows,
  more,
  onOpen,
  onReceive,
}: {
  rows: Restock[]
  more: number
  onOpen: (id: string) => void
  onReceive: (product: string) => void
}) {
  return (
    <Tile
      title="Cần nhập thêm"
      onMore={() => (location.hash = 'san-pham')}
      addLabel="Nhập hàng"
      onAdd={() => rows[0] && onReceive(rows[0].p.id)}
      menu={
        <DropdownMenuItem
          onSelect={() => {
            location.hash = 'san-pham'
          }}
        >
          Mở danh sách sản phẩm
        </DropdownMenuItem>
      }
    >
      <ul className="channels">
        {rows.map(({ p, v, l, h }) => (
          <li key={v.id}>
            <button onClick={() => onOpen(p.id)}>
              <Thumb p={p} color={v.name} />
              <span>
                {p.name}
                <small>
                  {v.name}
                  {l.coming > 0 && `, đang về ${l.coming}`}
                </small>
              </span>
              <b data-state={h}>{l.free <= 0 ? 'Hết' : `Còn ${l.free}`}</b>
            </button>
          </li>
        ))}
      </ul>
      {!rows.length && <p>Mọi phân loại đều trên mức tối thiểu.</p>}
      {more > 0 && (
        <Button asChild variant="link" className="rest w-fit px-0 text-sm font-medium has-[>svg]:px-0">
          <a href="#san-pham">
            Xem {more} phân loại khác
            <CaretRightIcon size={14} />
          </a>
        </Button>
      )}
    </Tile>
  )
}

function BalanceCard({ book, danger }: { book: Book; danger: boolean }) {
  const [days, setDays] = useState('30')
  const [mode, setMode] = useState<'chart' | 'table'>('chart')
  const n = Number(days),
    past = history(book, n)
  const done = book.items.filter((t) => t.done && offsetOf(t.date) > -n)
  const total = (k: Kind) => sum(done.filter((t) => t.kind === k))
  return (
    <section className="tile fund">
      <div className="top">
        <div>
          <h2>
            Quỹ theo ngày
            <span
              className={danger ? 'shield warn' : 'shield'}
              title={danger ? 'Sắp xuống dưới mức an toàn' : 'Trên mức an toàn trong 30 ngày tới'}
            >
              {danger ? <ShieldWarningIcon size={15} /> : <ShieldCheckIcon size={15} />}
            </span>
          </h2>
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          className="shadow-none"
          aria-label="Kiểu xem"
          value={mode}
          onValueChange={(v) => v && setMode(v as typeof mode)}
        >
          <ToggleGroupItem value="chart" aria-label="Biểu đồ">
            <ChartLineIcon />
          </ToggleGroupItem>
          <ToggleGroupItem value="table" aria-label="Bảng">
            <TableIcon />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="period">
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger variant="ghost" aria-label="Khoảng ngày">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {['7', '14', '30'].map((d) => (
              <SelectItem key={d} value={d}>
                {d} ngày qua
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="flows">
          <ArrowUpRightIcon size={14} className="up" aria-hidden="true" />
          Vào
          <Short n={total('in')} />
          <ArrowDownRightIcon size={14} className="down" aria-hidden="true" />
          Ra
          <Short n={total('out')} sign="−" />
        </span>
      </div>
      {mode === 'chart' ? (
        <Curve values={past} items={done} />
      ) : (
        <div className="daily" tabIndex={0} role="region" aria-label="Quỹ theo ngày">
          <table>
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Thay đổi</th>
                <th>Quỹ cuối ngày</th>
              </tr>
            </thead>
            <tbody>
              {past
                .map((v, i) => ({ v, o: i - n }))
                .reverse()
                .filter(({ o }) => o > -n && (o === 0 || done.some((t) => offsetOf(t.date) === o)))
                .map(({ v, o }) => (
                  <tr key={o}>
                    <td>{o ? shortDate(dayAt(o)) : 'Hôm nay'}</td>
                    <td className="money">{signedMillions(net(done.filter((t) => offsetOf(t.date) === o)))}</td>
                    <td className="money">{millions(v)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/** Đường cong đơn điệu qua từng ngày: đoạn không đổi vẫn phẳng, không vọt quá số thật. */
function smooth(p: [number, number][]) {
  const slope = p.slice(1).map(([x, y], i) => (y - p[i][1]) / (x - p[i][0]))
  const tangent = p.map((_, i) => {
    const a = slope[i - 1] ?? slope[i],
      b = slope[i] ?? slope[i - 1]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return p.slice(1).reduce((d, [x, y], i) => {
    const [px, py] = p[i],
      h = (x - px) / 3
    return `${d}C${px + h} ${py + tangent[i] * h} ${x - h} ${y - tangent[i + 1] * h} ${x} ${y}`
  }, `M${p[0][0]} ${p[0][1]}`)
}

function Curve({ values, items }: { values: number[]; items: Item[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(0)
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current!)
    return () => ro.disconnect()
  }, [])
  const n = values.length - 1,
    max = Math.max(...values),
    min = Math.min(...values)
  const X = (i: number) => (W * i) / n,
    Y = (v: number) => 111 - ((v - min) / (max - min || 1)) * 71
  const path = W ? smooth(values.map((v, i) => [X(i), Y(v)])) : ''
  const day = at === null || at > n ? null : at,
    date = day === null ? '' : dayAt(day - n)
  const list = items.filter((t) => t.date === date)
  const gap = Math.max(1, Math.round(n / 6)),
    ticks = [1, 2, 3, 4, 5].map((k) => k * gap).filter((i) => i <= n - gap * 0.8)
  const step = (d: number) => setAt(Math.max(0, Math.min(n, (day ?? n) + d)))
  return (
    <div
      ref={ref}
      className="curve"
      tabIndex={0}
      role="group"
      aria-label="Quỹ từng ngày, dùng phím mũi tên để xem"
      onPointerMove={(e) =>
        setAt(Math.max(0, Math.min(n, Math.round(((e.clientX - ref.current!.getBoundingClientRect().left) / W) * n))))
      }
      onPointerLeave={() => setAt(null)}
      onBlur={() => setAt(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          step(e.key === 'ArrowLeft' ? -1 : 1)
        }
      }}
    >
      <svg
        width={W}
        height={220}
        role="img"
        aria-label={`Quỹ từ ${millions(values[0])} tới ${millions(values[n])}, thấp nhất ${millions(min)}`}
      >
        <defs>
          <linearGradient id="past" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="183">
            <stop stopColor="var(--chart-shade)" />
            <stop offset="1" stopColor="var(--chart-shade-end)" />
          </linearGradient>
        </defs>
        {W > 0 && (
          <>
            <path d={`${path}V183H0Z`} fill="url(#past)" />
            <path d={path} fill="none" stroke="var(--chart-in)" />
            {ticks.map((i) => (
              <text key={i} x={X(i)} y={204} textAnchor="middle">
                {shortDate(dayAt(i - n))}
              </text>
            ))}
            <text x={W} y={204} textAnchor="end">
              Hôm nay
            </text>
            {day !== null && (
              <>
                <path d={`M${X(day)} 30V183`} stroke="var(--border-strong)" />
                <circle
                  cx={X(day)}
                  cy={Y(values[day])}
                  r="4"
                  fill="var(--card)"
                  stroke="var(--chart-in)"
                  strokeWidth="2"
                />
              </>
            )}
          </>
        )}
      </svg>
      {day !== null && (
        <div className="tip" role="status" style={X(day) > W / 2 ? { right: W - X(day) + 12 } : { left: X(day) + 12 }}>
          <strong>{day === n ? 'Hôm nay' : shortDate(date)}</strong>
          <dl>
            <dt>Tiền vào</dt>
            <dd>{millions(sum(list.filter((t) => t.kind === 'in')))}</dd>
            <dt>Tiền ra</dt>
            <dd>{millions(sum(list.filter((t) => t.kind === 'out')))}</dd>
            <dt>Quỹ cuối ngày</dt>
            <dd>{millions(values[day])}</dd>
          </dl>
        </div>
      )}
    </div>
  )
}

const Mark = ({ muted }: { muted: boolean }) => (
  <svg
    className="mark"
    width="28"
    height="28"
    viewBox="0 0 28 28"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    opacity={muted ? 0.42 : 1}
    aria-hidden="true"
  >
    <circle cx="14" cy="14" r="13.300" />
    <circle cx="14" cy="14" r="10.300" />
    {[11.5, 14.5, 17.5].map((y) => (
      <path key={y} d={`M4 ${y}c3.300-3.300 6.700-3.300 10 0s6.700 3.300 10 0`} />
    ))}
  </svg>
)

function ChannelCard({
  book,
  onAdd,
  onDebt,
  onHeld,
}: {
  book: Book
  onAdd: () => void
  onDebt: (k: Kind) => void
  onHeld: () => void
}) {
  const waiting = heldItems(book)
  const rows = ONLINE.map((name) => ({
    name,
    total: sum(waiting.filter((t) => t.category === name)),
  }))
  return (
    <Tile
      title="Tiền chưa về túi"
      onMore={() => onDebt('in')}
      addLabel="Thêm khoản thu"
      onAdd={onAdd}
      menu={<DropdownMenuItem onSelect={() => onDebt('in')}>Mở danh sách phải thu</DropdownMenuItem>}
    >
      <ul className="channels">
        {rows.map((r) => (
          <li key={r.name}>
            <button onClick={onHeld}>
              <Mark muted={!r.total} />
              <span>{r.name}</span>
              <Short n={r.total} />
            </button>
          </li>
        ))}
      </ul>
    </Tile>
  )
}

function DebtCard({
  book,
  kind,
  onAdd,
  onDebt,
  onOpen,
}: {
  book: Book
  kind: Kind
  onAdd: (k: Kind) => void
  onDebt: (k: Kind) => void
  onOpen: (id: string) => void
}) {
  const open = book.items.filter((t) => isDebt(t) && t.kind === kind).sort(byDate)
  const late = open.filter((t) => offsetOf(t.date) < 0),
    coming = open.filter((t) => offsetOf(t.date) >= 0),
    week = dueSoon(open),
    next = coming[0]
  const cell = (label: string, list: Item[]) => (
    <div key={label}>
      <dt>{label}</dt>
      <dd>
        {list.length ? (
          <>
            {list.length} · <Short n={sum(list)} />
          </>
        ) : (
          '-'
        )}
      </dd>
    </div>
  )
  return (
    <Tile
      title={kind === 'in' ? 'Phải thu' : 'Phải trả'}
      onMore={() => onDebt(kind)}
      addLabel={kind === 'in' ? 'Thêm khoản thu' : 'Thêm khoản chi'}
      onAdd={() => onAdd(kind)}
      menu={
        <>
          <DropdownMenuItem onSelect={() => onDebt(kind)}>Mở danh sách</DropdownMenuItem>
          {next && <DropdownMenuItem onSelect={() => onOpen(next.id)}>Mở khoản sắp tới</DropdownMenuItem>}
        </>
      }
    >
      <dl className="cells">
        {kind === 'out'
          ? [cell('Còn phải trả', open), cell('Quá hạn', late), cell('Trong 7 ngày', week)]
          : [cell('Quá hạn', late), cell('Chưa đến hạn', coming)]}
      </dl>
      <footer>
        <div>
          <span>Sắp tới</span>
          {next ? (
            <p>
              {shortDate(next.date)} · {next.name}
            </p>
          ) : (
            <p>Không có khoản nào</p>
          )}
        </div>
        <Button
          variant="link"
          className="px-0 max-[860px]:hidden text-sm font-medium has-[>svg]:px-0"
          onClick={() => onDebt(kind)}
        >
          Xem
          <CaretRightIcon size={14} />
        </Button>
      </footer>
    </Tile>
  )
}

function Months({ book }: { book: Book }) {
  const [back, setBack] = useState(0)
  const now = new Date(),
    month = (b: number) => {
      const d = new Date(now.getFullYear(), now.getMonth() - b, 1)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    }
  const done = book.items.filter((t) => t.done),
    current = month(back),
    list = done.filter((t) => t.date.startsWith(current))
  const older = done.some((t) => t.date < current),
    [y, m] = current.split('-')
  const side = (k: Kind) => {
    const mine = list.filter((t) => t.kind === k),
      total = sum(mine)
    const rows = Object.entries(Object.groupBy(mine, (t) => t.category))
      .map(([name, l]) => ({ name, total: sum(l!) }))
      .sort((a, b) => b.total - a.total)
    return (
      <div key={k}>
        <h3>
          {k === 'in' ? 'Tiền vào' : 'Tiền ra'}
          <Short n={total} />
        </h3>
        {rows.map((r) => (
          <div key={r.name} className="share">
            <span>{r.name}</span>
            <Short n={r.total} />
            <i style={{ width: `${(r.total / rows[0].total) * 100}%` }} className={k} />
          </div>
        ))}
        {!rows.length && <p>Chưa có khoản nào.</p>}
      </div>
    )
  }
  return (
    <section className="months">
      <header>
        <h2>Thu chi trong tháng</h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Tháng trước"
          disabled={!older}
          onClick={() => setBack(back + 1)}
        >
          <CaretLeftIcon size={16} />
        </Button>
        <span>
          Tháng {Number(m)}, {y}
        </span>
        <Button variant="ghost" size="icon" aria-label="Tháng sau" disabled={!back} onClick={() => setBack(back - 1)}>
          <CaretRightIcon size={16} />
        </Button>
      </header>
      <div>{(['in', 'out'] as Kind[]).map(side)}</div>
    </section>
  )
}
