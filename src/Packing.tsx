import { useEffect, useRef, useState } from 'react'
import { matches } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CaretRightIcon, MagnifyingGlassIcon, TruckIcon } from '@phosphor-icons/react'
import { ChannelIcon } from './Channels'
import { Track, isTracked, when } from './OrderPage'
import { keepGot, loadGot } from './kept'
import { summary } from './Orders'
import { PickScan } from './PickScan'
import { Thumb } from './Products'
import { ONLINE, depot } from './channels'
import { type Book, dong, offsetOf, shortDate } from './data'
import {
  type Level,
  type Order,
  STATUS,
  countOf,
  findVariant,
  lateOrders,
  levels,
  noPlace,
  payName,
  shortOrders,
  timeline,
  totalOf,
} from './shop'
import { PageHead, Row } from './views'
import { Badge } from '@/components/ui/badge'
import { Cell, ListFilter, ListGroup, useApp } from '@/components/mobile'

/** Đơn đã xác nhận, đang chờ gửi. `ready` đủ hàng để gửi ngay, `stuck` đang thiếu hàng. */
export function packList(b: Book) {
  const short = shortOrders(b),
    wait = b.orders.filter((o) => o.status === 'pack')
  return {
    ready: wait.filter((o) => !short.has(o.id)),
    stuck: wait.filter((o) => short.has(o.id)),
    sent: b.orders.filter((o) => o.status === 'ship' && o.shipped && !offsetOf(o.shipped)),
  }
}
export type PackTab = 'ready' | 'stuck' | 'sent'
const TABS: [PackTab, string][] = [
  ['ready', 'Cần đóng gói'],
  ['stuck', 'Thiếu hàng'],
  ['sent', 'Đã gửi hôm nay'],
]

type ListProps = { book: Book; tab: PackTab; setTab: (t: PackTab) => void; onOpen: (code: string) => void }
export function PackingView({ book, tab, setTab, onOpen }: ListProps) {
  const app = useApp()
  const [query, setQuery] = useState('')
  const [channel, setChannel] = useState('all')
  const lists = packList(book),
    { ready, stuck } = lists,
    late = lateOrders(book)
  const fits = (o: Order) =>
    (channel === 'all' || o.channel === channel) &&
    matches(
      `${o.code} ${o.customer} ${o.lines
        .map((l) => {
          const f = findVariant(book, l.variant)
          return `${f.product.name} ${f.variant.name} ${f.product.sku}`
        })
        .join(' ')}`,
      query,
    )
  const rows = lists[tab].filter(fits)
  const head = (
    <PageHead
      title={
        ready.length
          ? [
              [1, String(ready.length)],
              [3, 'đơn'],
              [2, 'đóng gói được ngay'],
            ]
          : 'Không còn đơn chờ đóng gói'
      }
      note={stuck.length ? `${stuck.length} đơn thiếu hàng, để lại chờ nhập thêm.` : 'Không có đơn nào thiếu hàng.'}
    />
  )
  const nothing =
    query.trim() || channel !== 'all'
      ? 'Không tìm thấy đơn nào.'
      : tab === 'ready'
        ? 'Đã đóng gói hết đơn đủ hàng.'
        : tab === 'stuck'
          ? 'Không có đơn nào thiếu hàng.'
          : 'Hôm nay chưa gửi đơn nào.'
  if (app)
    return (
      <>
        {head}
        <ListFilter
          title="Lọc đơn đóng gói"
          result={`${rows.length} đơn`}
          main={{
            label: 'Tình trạng đơn',
            items: TABS.map(([id, label]) => ({
              id,
              label: id === 'sent' ? 'Đã gửi' : label,
              count: lists[id].filter(fits).length,
            })),
            value: tab,
            onChange: (t) => setTab(t as PackTab),
          }}
          more={[
            {
              label: 'Kênh bán',
              items: [{ id: 'all', label: 'Mọi kênh' }, ...ONLINE.map((c) => ({ id: c, label: c }))],
              value: channel,
              onChange: setChannel,
            },
          ]}
        />
        {rows.length ? (
          <ListGroup>
            {rows.map((o) => {
              const s = summary(book, o),
                first = findVariant(book, o.lines[0].variant)
              return (
                <Cell
                  key={o.id}
                  media={<Thumb p={first.product} color={first.variant.name} />}
                  title={o.customer}
                  value={`${countOf(o.lines)} món`}
                  note={
                    <span>
                      {s.text}
                      {o.lines.length > 1 && ` ${s.more}`}
                    </span>
                  }
                  foot={
                    <>
                      <ChannelIcon c={o.channel} size={14} />
                      {o.code}
                    </>
                  }
                  badges={
                    <>
                      {late.has(o.id) && <Badge variant="danger">Trễ {late.get(o.id)} ngày</Badge>}
                      {noPlace(o) && <Badge variant="danger">Thiếu địa chỉ</Badge>}
                      {o.missing && <Badge variant="danger">Đã báo thiếu</Badge>}
                    </>
                  }
                  onPress={() => onOpen(o.code)}
                />
              )
            })}
          </ListGroup>
        ) : (
          <p className="m-empty">{nothing}</p>
        )}
      </>
    )
  return (
    <>
      {head}
      <Tabs className="gap-0" value={tab} onValueChange={(v) => setTab(v as PackTab)}>
        <TabsList variant="line" className="scrolltabs mb-4">
          {TABS.map(([k, label]) => (
            <TabsTrigger key={k} value={k}>
              {label}
              <span className="count">{lists[k].filter(fits).length}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={tab} className="min-w-0">
          <div className="filters flex-nowrap">
            <InputGroup>
              <InputGroupInput
                type="search"
                placeholder="Tìm mã đơn, khách hoặc sản phẩm"
                aria-label="Tìm đơn cần đóng gói"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && query.trim() && rows.length === 1) onOpen(rows[0].code)
                }}
              />
              <InputGroupAddon>
                <MagnifyingGlassIcon size={16} />
              </InputGroupAddon>
            </InputGroup>
            <Select value={channel} onValueChange={setChannel}>
              <SelectTrigger variant={channel === 'all' ? 'default' : 'soft'} aria-label="Kênh bán">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Mọi kênh</SelectItem>
                <SelectSeparator />
                {ONLINE.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {rows.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Đơn</TableHead>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead className="wide">Kênh</TableHead>
                  <TableHead className="wide">Ngày đặt</TableHead>
                  <TableHead className="text-right">Số món</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((o) => {
                  const s = summary(book, o)
                  return (
                    <Row key={o.id} t={o} openId={null} onOpen={() => onOpen(o.code)}>
                      <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                        <Button variant="inline" size="inline" className="rowbtn">
                          {o.code}
                        </Button>
                        <div className="text-meta text-muted-foreground">{o.customer}</div>
                      </TableHead>
                      <TableCell className="whitespace-normal">
                        {s.text}
                        {o.lines.length > 1 && <div className="text-meta text-muted-foreground">{s.more}</div>}
                        {noPlace(o) && <div className="text-meta text-danger">Chưa có địa chỉ giao</div>}
                        {late.has(o.id) && <div className="text-meta text-danger">Trễ {late.get(o.id)} ngày</div>}
                        {o.missing && <div className="text-meta text-danger">Đã báo không tìm thấy hàng</div>}
                      </TableCell>
                      <TableCell className="wide">
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <ChannelIcon c={o.channel} />
                          {o.channel}
                        </span>
                      </TableCell>
                      <TableCell className="wide">
                        <span className="text-muted-foreground">
                          {offsetOf(o.date) ? shortDate(o.date) : 'Hôm nay'}
                        </span>
                      </TableCell>
                      <TableCell className="num text-right">{countOf(o.lines)}</TableCell>
                    </Row>
                  )
                })}
              </TableBody>
            </Table>
          ) : (
            <p className="my-6 text-muted-foreground">{nothing}</p>
          )}
        </TabsContent>
      </Tabs>
    </>
  )
}

/** Lấy món này ở đâu: đơn trên mạng lấy trong kho trước, thiếu mới lấy ở cửa hàng. */
export const source = (l: Level, qty: number) => {
  const inside = Math.max(0, depot(l))
  return inside >= qty ? 'lấy ở kho' : inside ? `lấy ${inside} ở kho, ${qty - inside} ở cửa hàng` : 'lấy ở cửa hàng'
}

export type PackPageProps = {
  order: Order
  book: Book
  /** trang đã mở đơn này */ from: { href: string; label: string }
  /** mở màn đổi trả, chỉ có với đơn tại quầy còn đổi được */ onSwap?: () => void
  onSend: () => void
  onMissing: (variants: string[]) => void
  onPrint: () => void
}
/** Các món đã lấy và tình trạng hàng của một đơn, dùng chung cho máy tính và điện thoại. */
export function usePacking(o: Order, book: Book) {
  const [got, setMarks] = useState(() => loadGot(o.id).filter((v) => o.lines.some((l) => l.variant === v)))
  const setGot = (next: string[]) => {
    setMarks(next)
    keepGot(book, o.id, next)
  }
  const all = levels(book),
    short = shortOrders(book, all).get(o.id),
    pack = o.status === 'pack',
    store = o.channel === 'Cửa hàng',
    homeless = noPlace(o),
    phone = book.customers.find((c) => c.id === o.customerId)?.phone
  const left = o.lines.filter((l) => !got.includes(l.variant)),
    picking = pack && !short
  return { got, setGot, all, short, pack, store, homeless, phone, left, picking }
}

/** Trang một đơn cho nhân viên: đóng gói, hoặc chỉ xem khi khách hỏi. Đơn trên mạng không hiện tiền, đơn tại quầy có tổng tiền để đối chiếu với khách. */
export function PackPage({ order: o, book, from, onSwap, onSend, onMissing, onPrint }: PackPageProps) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [])
  const { got, setGot, all, short, pack, store, homeless, phone, left, picking } = usePacking(o, book)
  return (
    <article className="order">
      <nav className="crumbs" aria-label="Vị trí trang">
        <a href={from.href}>{from.label}</a>
        <CaretRightIcon size={12} aria-hidden="true" />
        <span aria-current="page">Đơn {o.code}</span>
      </nav>
      <div className="cols">
        <section className="journey" aria-label={pack ? 'Đóng gói đơn' : 'Đơn hàng'}>
          <header>
            <div>
              <h1 ref={title} tabIndex={-1} className="text-title">
                {STATUS[o.status].label}
              </h1>
              <p>{when(o)}</p>
            </div>
            {pack && (
              <Button
                size="lg"
                disabled={!picking || homeless || left.length > 0}
                aria-describedby={homeless ? 'pack-place' : 'pack-state'}
                onClick={onSend}
              >
                <TruckIcon size={16} />
                Giao cho vận chuyển
              </Button>
            )}
          </header>
          {pack &&
            (o.missing && short ? (
              <div id="pack-state" className="lack flex flex-wrap items-center gap-x-4 gap-y-2">
                <p>Đã báo không tìm thấy hàng. Chủ shop thấy đơn này trong mục Thiếu hàng.</p>
                <Button variant="secondary" size="sm" onClick={() => onMissing([])}>
                  Đã tìm thấy hàng
                </Button>
              </div>
            ) : short ? (
              <p id="pack-state" className="lack">
                Kho không đủ hàng. Để đơn này lại, khi hàng về thì đóng gói sau.
              </p>
            ) : (
              <p id="pack-state" className="mt-3 text-muted-foreground" aria-live="polite">
                {left.length
                  ? `Đã lấy ${got.length} trên ${o.lines.length} loại. Lấy đủ rồi mới giao được.`
                  : `Đã lấy đủ ${o.lines.length} trên ${o.lines.length} loại.`}
              </p>
            ))}
          {o.status === 'new' && <p className="mt-3 text-muted-foreground">Chủ shop chưa xác nhận đơn này.</p>}
          {o.reason && <p className="mt-3 text-muted-foreground">Lý do: {o.reason.toLowerCase()}.</p>}
          {isTracked(o) && <Track order={o} marks={timeline(book, o, short)} />}
          {!store && (
            <div className="to">
              <h2 className="text-subhead">Giao đến</h2>
              <p id="pack-place" className={homeless ? 'text-danger' : undefined}>
                {homeless ? 'Chưa có địa chỉ. Nhờ chủ shop thêm rồi mới giao được.' : o.place}
              </p>
              {o.note && <p className="mt-1 break-words">Ghi chú: {o.note}</p>}
            </div>
          )}
          <h2 className="text-subhead">{pack ? 'Lấy hàng' : `${countOf(o.lines)} sản phẩm`}</h2>
          {picking && (
            <div className="mt-3">
              <PickScan book={book} lines={o.lines} got={got} onGot={setGot} />
            </div>
          )}
          <ul className="lines">
            {o.lines.map((l) => {
              const { product, variant } = findVariant(book, l.variant),
                have = short?.[l.variant],
                name = `${product.name}, ${variant.name}`
              return (
                <li key={l.variant}>
                  <label className="picker">
                    {picking && (
                      <Checkbox
                        aria-label={`Đã lấy ${name}`}
                        checked={got.includes(l.variant)}
                        onCheckedChange={(on) => setGot(on ? [...got, l.variant] : got.filter((x) => x !== l.variant))}
                      />
                    )}
                    <Thumb p={product} color={variant.name} />
                    <span>
                      {product.name}
                      <small>
                        {pack && `${product.sku}, `}
                        {variant.name}
                        {have !== undefined ? (
                          <em>
                            {o.missing?.includes(l.variant)
                              ? ', không tìm thấy'
                              : `, chỉ giữ được ${have} trên ${l.qty}`}
                          </em>
                        ) : (
                          pack && `, ${source(all[l.variant], l.qty)}`
                        )}
                      </small>
                    </span>
                    <b>× {l.qty}</b>
                  </label>
                </li>
              )
            })}
          </ul>
        </section>
        <div className="side">
          <section>
            <h2 className="text-subhead">{store ? 'Khách hàng' : 'Người nhận'}</h2>
            <p>{o.customer}</p>
            {phone && <p className="soft num">{phone}</p>}
          </section>
          <section>
            <h2 className="text-subhead">Đơn hàng</h2>
            <dl>
              <div>
                <dt>Kênh bán</dt>
                <dd>{o.channel}</dd>
              </div>
              <div>
                <dt>Ngày đặt</dt>
                <dd>{offsetOf(o.date) ? shortDate(o.date) : 'Hôm nay'}</dd>
              </div>
              <div>
                <dt>Số món</dt>
                <dd>{countOf(o.lines)}</dd>
              </div>
              {store && (
                <>
                  <div>
                    <dt>Tổng tiền</dt>
                    <dd className="money">{dong(totalOf(o.lines))}</dd>
                  </div>
                  <div>
                    <dt>Trả bằng</dt>
                    <dd>{payName(o)}</dd>
                  </div>
                </>
              )}
            </dl>
          </section>
          <section>
            <div className="flex flex-wrap gap-2">
              {(pack || o.status === 'ship') && (
                <Button variant="secondary" size="lg" onClick={onPrint}>
                  In phiếu gửi
                </Button>
              )}
              {onSwap && (
                <Button variant="secondary" size="lg" onClick={onSwap}>
                  Đổi trả đơn này
                </Button>
              )}
              {picking && (
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={!left.length}
                  aria-describedby="pack-lack"
                  onClick={() => onMissing(left.map((l) => l.variant))}
                >
                  Báo thiếu hàng
                </Button>
              )}
            </div>
            {picking && (
              <p id="pack-lack" className="soft mt-2">
                {left.length
                  ? 'Đánh dấu món đã lấy trước. Món chưa đánh dấu sẽ được báo là không tìm thấy.'
                  : 'Món nào không tìm thấy thì bỏ dấu rồi bấm Báo thiếu hàng.'}
              </p>
            )}
          </section>
        </div>
      </div>
    </article>
  )
}
