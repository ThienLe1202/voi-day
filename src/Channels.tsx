import { type ReactNode, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  GlobeSimpleIcon,
  InfoIcon,
  LinkSimpleIcon,
  ShoppingBagIcon,
  StorefrontIcon,
  TiktokLogoIcon,
} from '@phosphor-icons/react'
import { DayBars, salesByDay } from './Bars'
import { ListingBadge, Photo, STATE } from './Listing'
import { type LostActions, LostList } from './Lost'
import { Panel } from './Panel'
import { StockList } from './StockList'
import {
  type Gap,
  type Market,
  type MarketListing,
  MARKETS,
  ONLINE,
  type Online,
  SELLER_URL,
  type Sync,
  agoText,
  gapsOf,
  measure,
  onSale,
} from './channels'
import { type Book, dong, millions, offsetOf } from './data'
import { CHANNELS, type Channel, type Product, findVariant, isSale, levels } from './shop'
import { Cell, Chips, Dash, ListFilter, ListGroup, useApp } from '@/components/mobile'
import { Name, PageHead, Row } from './views'

const CHANNEL_ICONS = {
  'Cửa hàng': StorefrontIcon,
  'Web riêng': GlobeSimpleIcon,
  Shopee: ShoppingBagIcon,
  'TikTok Shop': TiktokLogoIcon,
}
export const ChannelIcon = ({ c, size = 16 }: { c: Channel; size?: number }) => {
  const Icon = CHANNEL_ICONS[c]
  return <Icon size={size} className="shrink-0 text-muted-foreground" aria-hidden="true" />
}
const Demo = ({
  children = 'Dữ liệu mẫu. Đồng bộ ở đây là mô phỏng, chưa nối với tài khoản thật trên sàn.',
}: {
  children?: ReactNode
}) => (
  <p className="demo">
    <InfoIcon size={15} />
    {children}
  </p>
)
const percent = (n: number) => `${(n * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`

export const SyncBadge = ({ sync, gaps }: { sync: Sync; gaps: Gap[] }) =>
  gaps.length ? (
    <Badge variant={gaps.some((g) => g.over) ? 'danger' : 'warning'}>Lệch {gaps.length} phân loại</Badge>
  ) : (
    <Badge variant="success">{sync.auto ? 'Khớp tồn' : 'Khớp tồn, đang tắt tự động'}</Badge>
  )

export type ChannelTab = 'all' | 'web' | 'market'
type Props = {
  book: Book
  tab: ChannelTab
  setTab: (t: ChannelTab) => void
  openId: string | null
  onOpen: (id: string) => void
  onEdit: (product: string) => void
  onSync: (c: Online) => void
  onSyncStock: (p?: Product) => void
  lost: LostActions
}

export function ChannelsView({ lost, book, tab, setTab, openId, onOpen, onEdit, onSync, onSyncStock }: Props) {
  const app = useApp()
  const all = levels(book),
    gaps = Object.fromEntries(ONLINE.map((c) => [c, gapsOf(book, c, all)])) as Record<Online, Gap[]>
  const wrong = ONLINE.filter((c) => gaps[c].length),
    over = ONLINE.reduce((n, c) => n + gaps[c].filter((g) => g.over).length, 0)
  const live = book.listings.filter((l) => l.state === 'live').length,
    loose = book.market.filter((m) => !m.productId).length
  return (
    <Dash on={tab === 'all'}>
      <PageHead
        title={
          wrong.length
            ? [
                [1, wrong.join(', ')],
                [4, 'đang hiện'],
                [2, 'sai tồn'],
              ]
            : 'Mọi kênh đang khớp tồn'
        }
        note={
          over
            ? `${over} phân loại hiện nhiều hơn số bán được, khách có thể đặt trúng hàng đã hết.`
            : 'Bốn kênh dùng chung một tồn kho.'
        }
      />
      <Demo />
      <LostList {...lost} book={book} />
      <Tabs className="gap-0" value={tab} onValueChange={(v) => setTab(v as ChannelTab)}>
        <TabsList variant="line" className="scrolltabs mb-4">
          <TabsTrigger value="all">Tổng quan</TabsTrigger>
          <TabsTrigger value="web">
            {app ? 'Web' : 'Web của shop'}
            <span className="count">{live}</span>
          </TabsTrigger>
          <TabsTrigger value="market">
            {app ? 'Sàn' : 'Shopee, TikTok Shop'}
            <span className="count">{book.market.length}</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value={tab} className="min-w-0">
          {tab === 'all' && (
            <Overview book={book} gaps={gaps} onOpen={onOpen} onSync={onSync} onSyncStock={onSyncStock} />
          )}
          {tab === 'web' && <WebList book={book} onEdit={onEdit} />}
          {tab === 'market' && <MarketList book={book} openId={openId} onOpen={onOpen} loose={loose} />}
        </TabsContent>
      </Tabs>
    </Dash>
  )
}

function Overview({
  book,
  gaps,
  onOpen,
  onSync,
  onSyncStock,
}: {
  book: Book
  gaps: Record<Online, Gap[]>
  onOpen: (id: string) => void
  onSync: (c: Online) => void
  onSyncStock: (p?: Product) => void
}) {
  const app = useApp()
  const [period, setPeriod] = useState('14')
  const n = Number(period),
    all = levels(book),
    orders = book.orders.filter((o) => -offsetOf(o.date) < n),
    total = measure(book, orders).revenue
  const series = CHANNELS.map((c) => salesByDay(book, n, c)),
    top = Math.max(...series.flat().map((d) => d.total))
  const stock = <StockList book={book} gaps={gaps} onOpen={onOpen} onSync={onSyncStock} />
  if (app)
    return (
      <>
        {stock}
        <section className="tile">
          <header>
            <h2>So sánh các kênh</h2>
          </header>
          <div className="my-3">
            <Chips
              label="Khoảng thời gian"
              items={['7', '14', '30'].map((d) => ({ id: d, label: `${d} ngày` }))}
              value={period}
              onChange={setPeriod}
            />
          </div>
          <ListGroup>
            {CHANNELS.map((c) => {
              const m = measure(
                  book,
                  orders.filter((o) => o.channel === c),
                ),
                online = c !== 'Cửa hàng' ? c : null
              return (
                <Cell
                  key={c}
                  media={
                    <span className="thumb">
                      <ChannelIcon c={c} size={20} />
                    </span>
                  }
                  title={c}
                  value={dong(m.revenue)}
                  note={
                    <span>
                      {m.count} đơn, lãi {millions(m.profit)}
                    </span>
                  }
                  noteEnd={<span className="m-cell-note">{percent(total ? m.revenue / total : 0)}</span>}
                  foot={online ? `Đồng bộ ${agoText(book.sync[online].at)}` : 'Bán tại quầy'}
                  badges={online && <SyncBadge sync={book.sync[online]} gaps={gaps[online]} />}
                  href={online ? undefined : '#cua-hang'}
                  onPress={online ? () => onOpen(online) : undefined}
                />
              )
            })}
          </ListGroup>
        </section>
      </>
    )
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-heading">So sánh các kênh</h2>
        <Segmented className="w-fit" value={period} onValueChange={setPeriod}>
          {['7', '14', '30'].map((d) => (
            <SegmentedItem key={d} value={d}>
              {d} ngày
            </SegmentedItem>
          ))}
        </Segmented>
      </div>
      <div className="kinds">
        {CHANNELS.map((c, i) => {
          const m = measure(
              book,
              orders.filter((o) => o.channel === c),
            ),
            online = c !== 'Cửa hàng' ? c : null
          const selling = book.products.map((p) => onSale(book, c, p, all)).filter((x) => x !== null)
          return (
            <section key={c} className="tile">
              <header>
                <ChannelIcon c={c} size={18} />
                <h3>
                  {online ? (
                    <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(online)}>
                      {c}
                    </Button>
                  ) : (
                    <a className="hover:underline" href="#cua-hang">
                      {c}
                    </a>
                  )}
                </h3>
                {online ? <SyncBadge sync={book.sync[online]} gaps={gaps[online]} /> : <Badge>Bán tại quầy</Badge>}
              </header>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="money text-figure">{millions(m.revenue)}</span>
                <span className="text-meta text-muted-foreground">
                  {percent(total ? m.revenue / total : 0)} doanh thu
                </span>
              </div>
              <DayBars days={series[i]} top={top} at={null} setAt={() => {}} still />
              <dl className="cells">
                <div>
                  <dt>Đơn</dt>
                  <dd>{m.count}</dd>
                </div>
                <div>
                  <dt>Lãi sau phí</dt>
                  <dd className="money">{millions(m.profit)}</dd>
                </div>
                <div>
                  <dt>Đang bán</dt>
                  <dd>{selling.reduce((s, x) => s + x, 0)} món</dd>
                </div>
              </dl>
              <footer>
                {online ? (
                  <>
                    <span>
                      {book.sync[online].auto ? 'Tự đồng bộ' : 'Đang tắt tự đồng bộ'}, {agoText(book.sync[online].at)}
                    </span>
                    <Button variant={gaps[online].length ? 'soft' : 'ghost'} size="sm" onClick={() => onSync(online)}>
                      <ArrowsClockwiseIcon size={14} />
                      Đồng bộ
                    </Button>
                  </>
                ) : (
                  <>
                    <span>Tồn đang bày tại cửa hàng</span>
                    <Button asChild variant="ghost" size="sm">
                      <a href="#cua-hang">Mở cửa hàng</a>
                    </Button>
                  </>
                )}
              </footer>
            </section>
          )
        })}
      </div>
      {stock}
    </>
  )
}

function WebList({ book, onEdit }: { book: Book; onEdit: (product: string) => void }) {
  const app = useApp()
  const [state, setState] = useState('all')
  const all = levels(book),
    rows = book.products
      .map((p) => ({ p, l: book.listings.find((x) => x.id === p.id) }))
      .filter(({ l }) => state === 'all' || (l?.state ?? 'none') === state)
  if (app)
    return (
      <>
        <ListFilter
          main={{
            label: 'Trạng thái',
            items: [
              { id: 'all', label: 'Tất cả' },
              ...Object.entries(STATE).map(([id, [label]]) => ({ id, label })),
              { id: 'none', label: 'Chưa đăng' },
            ].map((x) => ({
              ...x,
              count: book.products.filter(
                (p) => x.id === 'all' || (book.listings.find((l) => l.id === p.id)?.state ?? 'none') === x.id,
              ).length,
            })),
            value: state,
            onChange: setState,
          }}
        />
        <ListGroup title="Chọn sản phẩm để soạn trang bán">
          {rows.map(({ p, l }) => (
            <Cell
              key={p.id}
              media={<Photo src={l?.photos[0]} p={p} className="thumb" />}
              title={l?.title ?? p.name}
              value={l && dong(l.price)}
              note={<span>{p.brand}</span>}
              foot={
                l?.state === 'live'
                  ? `Còn ${onSale(book, 'Web riêng', p, all) ?? 0} trên web`
                  : `${p.variants.length} phân loại`
              }
              badges={<ListingBadge state={l?.state} />}
              onPress={() => onEdit(p.id)}
            />
          ))}
        </ListGroup>
        {!rows.length && <p className="m-empty">Không có sản phẩm nào ở trạng thái này.</p>}
      </>
    )
  return (
    <>
      <div className="filters">
        <Select value={state} onValueChange={setState}>
          <SelectTrigger variant={state === 'all' ? 'default' : 'soft'} aria-label="Trạng thái">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi trạng thái</SelectItem>
            <SelectSeparator />
            {Object.entries(STATE).map(([k, [label]]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
            <SelectItem value="none">Chưa đăng</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-meta text-muted-foreground">Bấm một sản phẩm để soạn và xem trước trang bán.</span>
      </div>
      {rows.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sản phẩm</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="wide text-right">Phân loại</TableHead>
              <TableHead className="wide text-right">Tồn trên web</TableHead>
              <TableHead className="text-right">Giá trên web</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ p, l }) => (
              <Row key={p.id} t={p} openId={null} onOpen={onEdit}>
                <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                  <span className="withthumb">
                    <Photo src={l?.photos[0]} p={p} className="small" />
                    <span>
                      <Button variant="inline" size="inline" className="rowbtn">
                        {l?.title ?? p.name}
                      </Button>
                      <span className="block text-meta text-muted-foreground">{p.brand}</span>
                    </span>
                  </span>
                </TableHead>
                <TableCell>
                  <ListingBadge state={l?.state} />
                </TableCell>
                <TableCell className="wide num text-right">
                  <span className="text-muted-foreground">{l ? `${l.variants.length}/${p.variants.length}` : '-'}</span>
                </TableCell>
                <TableCell className="wide num text-right">
                  {(l?.state === 'live' && onSale(book, 'Web riêng', p, all)) || '-'}
                </TableCell>
                <TableCell className="text-right">
                  <span className="money font-semibold">{l ? dong(l.price) : '-'}</span>
                </TableCell>
              </Row>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="my-6 text-muted-foreground">Không có sản phẩm nào ở trạng thái này.</p>
      )}
    </>
  )
}

const MARKET_STATE = {
  live: ['Đang bán', 'success'],
  review: ['Sàn đang duyệt', 'warning'],
  hidden: ['Đã ẩn', 'default'],
} as const
const Seller = ({ c, size = 'sm' }: { c: Market; size?: 'sm' | 'lg' }) => (
  <Button asChild variant="secondary" size={size}>
    <a href={SELLER_URL[c]} target="_blank" rel="noreferrer">
      Mở trang quản lý {c}
      <ArrowSquareOutIcon size={14} />
    </a>
  </Button>
)

function MarketList({
  book,
  openId,
  onOpen,
  loose,
}: {
  book: Book
  openId: string | null
  onOpen: (id: string) => void
  loose: number
}) {
  const app = useApp()
  const [channel, setChannel] = useState('all')
  const all = levels(book),
    rows = book.market
      .filter((m) => channel === 'all' || m.channel === channel)
      .sort((a, b) => Number(!!a.productId) - Number(!!b.productId))
  if (app)
    return (
      <>
        <ListFilter
          main={{
            label: 'Sàn',
            items: [
              { id: 'all', label: 'Tất cả' },
              ...MARKETS.map((c) => ({ id: c as string, label: c as string })),
            ].map((x) => ({ ...x, count: book.market.filter((m) => x.id === 'all' || m.channel === x.id).length })),
            value: channel,
            onChange: setChannel,
          }}
        />
        <ListGroup title={loose ? `Còn ${loose} tin chưa nối với kho` : 'Mọi tin đã nối với kho'}>
          {rows.map((m) => {
            const p = book.products.find((x) => x.id === m.productId),
              [label, tone] = MARKET_STATE[m.state],
              left = p && onSale(book, m.channel, p, all)
            return (
              <Cell
                key={m.id}
                title={m.title}
                value={dong(m.price)}
                note={
                  <span>
                    {p ? `Nối với ${p.sku}${left == null ? '' : `, còn ${left} trên sàn`}` : 'Chưa nối với kho'}
                  </span>
                }
                foot={
                  <>
                    <ChannelIcon c={m.channel} size={14} />
                    {m.channel}
                  </>
                }
                badges={p ? <Badge variant={tone}>{label}</Badge> : <Badge variant="danger">Chưa nối</Badge>}
                onPress={() => onOpen(m.id)}
              />
            )
          })}
        </ListGroup>
        <div className="mt-4 grid gap-2">
          {MARKETS.filter((c) => channel === 'all' || c === channel).map((c) => (
            <Seller key={c} c={c} size="lg" />
          ))}
        </div>
      </>
    )
  return (
    <>
      <p className="mb-4 max-w-[68ch] text-meta text-muted-foreground">
        Tin bán được đăng và sửa trên chính sàn đó. Ở đây bạn nối tin với sản phẩm trong kho để theo dõi tồn và đơn.
        {loose > 0 && ` Còn ${loose} tin chưa nối.`}
      </p>
      <div className="filters">
        <Segmented className="w-fit" value={channel} onValueChange={setChannel}>
          <SegmentedItem value="all">Tất cả</SegmentedItem>
          {MARKETS.map((c) => (
            <SegmentedItem key={c} value={c}>
              {c}
            </SegmentedItem>
          ))}
        </Segmented>
        <span className="mr-auto" />
        {MARKETS.filter((c) => channel === 'all' || c === channel).map((c) => (
          <Seller key={c} c={c} />
        ))}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tin trên sàn</TableHead>
            <TableHead>Nối với kho</TableHead>
            <TableHead className="wide">Trạng thái</TableHead>
            <TableHead className="wide text-right">Tồn trên sàn</TableHead>
            <TableHead className="wide text-right">Giá trên sàn</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((m) => {
            const p = book.products.find((x) => x.id === m.productId),
              [label, tone] = MARKET_STATE[m.state]
            return (
              <Row key={m.id} t={m} openId={openId} onOpen={onOpen}>
                <Name t={{ name: m.title }}>
                  <div className="mt-0.5 flex items-center gap-1.5 text-meta text-muted-foreground">
                    <ChannelIcon c={m.channel} size={14} />
                    {m.channel}
                  </div>
                </Name>
                <TableCell>
                  {p ? (
                    <span className="text-meta text-muted-foreground">{p.sku}</span>
                  ) : (
                    <Badge variant="danger">Chưa nối</Badge>
                  )}
                </TableCell>
                <TableCell className="wide">
                  <Badge variant={tone}>{label}</Badge>
                </TableCell>
                <TableCell className="wide num text-right">{(p && onSale(book, m.channel, p, all)) ?? '-'}</TableCell>
                <TableCell className="wide money text-right">{dong(m.price)}</TableCell>
              </Row>
            )
          })}
        </TableBody>
      </Table>
    </>
  )
}

/** Cài đặt đồng bộ của một kênh online và các phân loại đang hiện sai tồn. */
export function ChannelPanel({
  channel: c,
  book,
  onClose,
  onOpen,
  onSync,
  onSet,
  onOrders,
}: {
  channel: Online
  book: Book
  onClose: () => void
  onOpen: (id: string) => void
  onSync: () => void
  onSet: (patch: Partial<Sync>) => void
  onOrders: () => void
}) {
  const sync = book.sync[c],
    gaps = gapsOf(book, c),
    m = measure(
      book,
      book.orders.filter((o) => o.channel === c && -offsetOf(o.date) < 30),
    )
  const number = (id: 'buffer' | 'fee', label: string, unit: string, note: string) => (
    <div className="field">
      <label className="text-sm font-medium" htmlFor={`y-${id}`}>
        {label}
      </label>
      <InputGroup>
        <InputGroupInput
          id={`y-${id}`}
          inputMode="numeric"
          value={sync[id]}
          onChange={(e) =>
            onSet({ [id]: Math.min(id === 'fee' ? 60 : 99, Number(e.target.value.replace(/\D/g, '').slice(0, 2))) })
          }
        />
        <InputGroupAddon align="inline-end">{unit}</InputGroupAddon>
      </InputGroup>
      <small className="text-meta text-muted-foreground">{note}</small>
    </div>
  )
  return (
    <Panel title={c} onClose={onClose}>
      <div className="mt-1 flex items-center gap-2">
        <SyncBadge sync={sync} gaps={gaps} />
        <span className="text-meta text-muted-foreground">{agoText(sync.at)}</span>
      </div>
      <Button size="lg" className="mt-6 w-full" onClick={onSync}>
        <ArrowsClockwiseIcon size={16} />
        Đồng bộ ngay
      </Button>
      <Demo>Mô phỏng trên dữ liệu mẫu, không gửi gì ra ngoài.</Demo>
      {gaps.length > 0 && (
        <>
          <div className="mt-2 mb-1 text-label">Đang hiện sai tồn</div>
          <ul className="lines">
            {gaps.slice(0, 8).map((g) => {
              const { product, variant } = findVariant(book, g.variant)
              return (
                <li key={g.variant}>
                  <span>
                    <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(product.id)}>
                      {product.name}
                    </Button>
                    <small>{variant.name}</small>
                  </span>
                  <b data-state={g.over ? 'out' : undefined}>
                    Hiện {g.shown}
                    <small>nên là {g.right}</small>
                  </b>
                </li>
              )
            })}
          </ul>
          {gaps.length > 8 && (
            <p className="mt-2 text-meta text-muted-foreground">và {gaps.length - 8} phân loại khác</p>
          )}
        </>
      )}
      <div className="mt-6 flex flex-col gap-4">
        <div className="field">
          <span className="text-sm font-medium">Tự đồng bộ khi kho thay đổi</span>
          <Segmented value={sync.auto ? 'on' : 'off'} onValueChange={(v) => onSet({ auto: v === 'on' })}>
            <SegmentedItem value="on">Bật</SegmentedItem>
            <SegmentedItem value="off">Tắt</SegmentedItem>
          </Segmented>
        </div>
        <div className="two">
          {number('buffer', 'Giữ lại mỗi loại', 'món', 'Không đưa lên kênh, tránh bán lố.')}
          {number('fee', 'Phí ước tính', '%', 'Áp dụng cho đơn mới.')}
        </div>
      </div>
      <dl className="facts full">
        <dt>Đơn 30 ngày qua</dt>
        <dd>{m.count}</dd>
        <dt>Doanh thu</dt>
        <dd className="money">{millions(m.revenue)}</dd>
        <dt>Phí kênh giữ lại</dt>
        <dd className="money">{millions(m.fee)}</dd>
        <dt>Lãi sau phí</dt>
        <dd className="money">{millions(m.profit)}</dd>
        <dt>Hoàn, huỷ</dt>
        <dd>{percent(m.failed)}</dd>
      </dl>
      <Separator className="my-6" />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="lg" onClick={onOrders}>
          Xem đơn của kênh
        </Button>
        {c !== 'Web riêng' && <Seller c={c} size="lg" />}
      </div>
    </Panel>
  )
}

/** Một tin trên sàn: chỉ xem, và nối với sản phẩm trong kho. */
export function MarketPanel({
  listing: m,
  book,
  onClose,
  onOpen,
  onLink,
}: {
  listing: MarketListing
  book: Book
  onClose: () => void
  onOpen: (id: string) => void
  onLink: (product?: string) => void
}) {
  const p = book.products.find((x) => x.id === m.productId),
    all = levels(book),
    [label, tone] = MARKET_STATE[m.state],
    { pushed } = book.sync[m.channel]
  const sold = p
    ? book.orders
        .filter((o) => o.channel === m.channel && isSale(o) && -offsetOf(o.date) < 30)
        .flatMap((o) => o.lines)
        .filter((l) => p.variants.some((v) => v.id === l.variant))
        .reduce((s, l) => s + l.qty, 0)
    : 0
  return (
    <Panel title={m.title} onClose={onClose}>
      <div className="money mt-1 text-display">{dong(m.price)}</div>
      <div className="mt-2 mb-6 flex flex-wrap items-center gap-2">
        <Badge variant={tone}>{label}</Badge>
        <span className="flex items-center gap-1.5 text-meta text-muted-foreground">
          <ChannelIcon c={m.channel} size={14} />
          {m.channel}
        </span>
      </div>
      <Seller c={m.channel} size="lg" />
      <p className="mt-2 text-meta text-muted-foreground">Tên, ảnh, giá và mô tả sửa ở trang của sàn.</p>
      <div className="field mt-6">
        <label className="flex items-center gap-1.5 text-sm font-medium" htmlFor="m-link">
          <LinkSimpleIcon size={14} />
          Nối với sản phẩm trong kho
        </label>
        <Select value={m.productId ?? 'none'} onValueChange={(v) => onLink(v === 'none' ? undefined : v)}>
          <SelectTrigger className="w-full" id="m-link">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Chưa nối</SelectItem>
            <SelectSeparator />
            {book.products.map((x) => (
              <SelectItem key={x.id} value={x.id}>
                {x.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!p && <span className="text-meta text-muted-foreground">Chưa nối thì tồn trên sàn không tự cập nhật.</span>}
      </div>
      {p && (
        <>
          <table className="mini">
            <thead>
              <tr>
                <th>Phân loại</th>
                <th>Trên sàn</th>
                <th>Bán được</th>
              </tr>
            </thead>
            <tbody>
              {p.variants.map((v) => {
                const shown = pushed[v.id],
                  free = Math.max(0, all[v.id].free)
                return (
                  <tr key={v.id}>
                    <th scope="row">{v.name}</th>
                    <td data-state={(shown ?? 0) > free ? 'out' : undefined}>{shown ?? '-'}</td>
                    <td>{free}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <dl className="facts full">
            <dt>Đã bán 30 ngày</dt>
            <dd>{sold}</dd>
            <dt>Giá tại cửa hàng</dt>
            <dd className="money">{dong(p.price)}</dd>
          </dl>
          <Button variant="link" size="sm" className="mt-3 px-0" onClick={() => onOpen(p.id)}>
            Xem sản phẩm trong kho
          </Button>
        </>
      )}
    </Panel>
  )
}
