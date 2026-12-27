import { useApp } from '@/components/mobile'
import { useState } from 'react'
import { cn, matches } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Toggle } from '@/components/ui/toggle'
import {
  ArrowsLeftRightIcon,
  BackpackIcon,
  CaretDownIcon,
  CaretRightIcon,
  CaretUpIcon,
  ClipboardTextIcon,
  DownloadSimpleIcon,
  MagnifyingGlassIcon,
  PantsIcon,
  PencilSimpleIcon,
  PlusIcon,
  SneakerIcon,
  TShirtIcon,
  XIcon,
} from '@phosphor-icons/react'
import { ChannelIcon } from './Channels'
import { onSale, partsOf, priceOn } from './channels'
import { coverOf, photoOf } from './photos'
import { STATE } from './Listing'
import { DatePicker } from './DatePicker'
import { type Leave, LeaveBar, useChanged, useLeave } from './Leave'
import { Panel } from './Panel'
import { type Book, dayAt, dong, millions, shortDate } from './data'
import {
  CHANNELS,
  GENDERS,
  GROUPS,
  type Group,
  SPORTS,
  type Health,
  type Level,
  type Line,
  type Product,
  type Receipt,
  countOf,
  daysLeft,
  lackOf,
  levels,
  movesOf,
  productHealth,
  sumLevels,
  totalOf,
  unitOf,
  variantHealth,
} from './shop'
import { type LostActions, LostList } from './Lost'
import { PageHead, Row, Stats } from './views'

export const ICONS = { Giày: SneakerIcon, Áo: TShirtIcon, Quần: PantsIcon, 'Phụ kiện': BackpackIcon }
export const Thumb = ({ p, color }: { p: Product; color?: string }) => {
  const src = (color && photoOf(p, color.split(', ')[0])) || coverOf(p),
    Icon = ICONS[p.group]
  return src ? (
    <img className="thumb object-cover" src={src} alt="" loading="lazy" />
  ) : (
    <i className="thumb" aria-hidden="true">
      <Icon size={18} />
    </i>
  )
}

export const COLOR = { out: 'danger', low: 'warning', slow: 'default', ok: 'success' } as const
export const FILTERS: [Health | 'all', string][] = [
  ['all', 'Mọi tình trạng'],
  ['out', 'Có loại hết hàng'],
  ['low', 'Sắp hết'],
  ['slow', 'Bán chậm'],
  ['ok', 'Đủ hàng'],
]
const left = (n: number | null) => (n === null ? 'Chưa bán' : n > 90 ? 'Hơn 90 ngày' : n ? `${n} ngày` : 'Hết')

type ProductRow = { p: Product; t: Level; h: { state: Health; text: string } }
const NEED = { out: 0, low: 1, ok: 2, slow: 2 }
/** Sản phẩm chưa bán được cái nào không có số ngày, luôn xếp sau. */
const days = (r: ProductRow) => daysLeft(r.t) ?? Infinity
/** Hết hàng lên đầu, rồi sắp hết, rồi các loại còn lại. Cùng mức thì hàng sắp bán hết sớm hơn đứng trước. */
const byNeed = (a: ProductRow, b: ProductRow) =>
  NEED[a.h.state] - NEED[b.h.state] || (days(a) < days(b) ? -1 : days(a) > days(b) ? 1 : 0)

const COLUMNS = {
  depot: (r: ProductRow) => r.t.on - r.t.shop,
  shop: (r: ProductRow) => r.t.shop,
  free: (r: ProductRow) => r.t.free,
  days: (r: ProductRow) => daysLeft(r.t),
  price: (r: ProductRow) => r.p.price,
}
type Sort = { key: keyof typeof COLUMNS; up: boolean }
/** Không chọn cột nào thì giữ thứ tự theo mức cần nhập. */
const sorted = (list: ProductRow[], sort: Sort | null) =>
  sort
    ? list.toSorted((a, b) => {
        const x = COLUMNS[sort.key](a),
          y = COLUMNS[sort.key](b)
        if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
        return sort.up ? x - y : y - x
      })
    : list

/** Bộ lọc và các sản phẩm đang hiện, dùng chung cho bảng trên máy tính và danh sách trên điện thoại. */
export function useProductList(book: Book) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('all')
  const [brand, setBrand] = useState('all')
  const [state, setState] = useState<string>('all')
  const all = levels(book)
  const rows = book.products.map((p) => ({ p, t: sumLevels(p, all), h: productHealth(p, all) }))
  const list = rows
    .toSorted(byNeed)
    .filter(
      ({ p, h }) =>
        (group === 'all' || p.group === group) &&
        (brand === 'all' || p.brand === brand) &&
        (state === 'all' || h.state === state) &&
        matches(`${p.sku} ${p.brand} ${p.name} ${p.variants.map((v) => v.name).join(' ')}`, query),
    )
  const variants = book.products.flatMap((p) => p.variants.map((v) => variantHealth(p, all[v.id]))),
    out = variants.filter((h) => h === 'out').length,
    low = variants.filter((h) => h === 'low').length
  const filtered = query.trim() || group !== 'all' || brand !== 'all' || state !== 'all'
  return { query, setQuery, group, setGroup, brand, setBrand, state, setState, rows, list, out, low, filtered }
}

export function ProductsView({
  book,
  openId,
  onOpen,
  lost,
}: {
  book: Book
  openId: string | null
  onOpen: (id: string) => void
  lost: LostActions
}) {
  const { query, setQuery, group, setGroup, brand, setBrand, state, setState, rows, list, out, low, filtered } =
    useProductList(book)
  const [sort, setSort] = useState<Sort | null>(null)
  /** Bấm lần đầu xếp số nhỏ trước (giá thì cao trước), lần hai đảo chiều, lần ba về thứ tự cần nhập. */
  const head = (key: Sort['key'], label: string, className = '', upFirst = true) => {
    const on = sort?.key === key,
      Icon = (on ? sort.up : upFirst) ? CaretUpIcon : CaretDownIcon
    return (
      <TableHead
        className={cn('text-right', className)}
        aria-sort={on ? (sort.up ? 'ascending' : 'descending') : undefined}
      >
        <button
          type="button"
          className="sorter"
          data-on={on ? '' : undefined}
          onClick={() => setSort(!on ? { key, up: upFirst } : sort.up === upFirst ? { key, up: !upFirst } : null)}
        >
          {label}
          <Icon size={12} weight="bold" aria-hidden="true" />
        </button>
      </TableHead>
    )
  }
  return (
    <>
      <PageHead
        title={
          out + low
            ? [
                [1, String(out + low)],
                [3, 'phân loại'],
                [4, 'cần'],
                [2, 'nhập thêm'],
              ]
            : 'Kho đang đủ hàng'
        }
        note={
          out + low
            ? `${out} phân loại đã hết để bán, ${low} phân loại dưới mức tối thiểu.`
            : 'Không có phân loại nào dưới mức tối thiểu.'
        }
      />
      <LostList {...lost} book={book} />
      <Stats
        items={[
          ['Tổng tồn', rows.reduce((s, r) => s + r.t.on, 0).toLocaleString('vi-VN')],
          ['Đang ở cửa hàng', String(rows.reduce((s, r) => s + r.t.shop, 0))],
          ['Giá vốn hàng tồn', millions(rows.reduce((s, r) => s + r.t.on * r.p.cost, 0))],
          ['Bán trong 7 ngày', String(rows.reduce((s, r) => s + r.t.sold7, 0))],
        ]}
      />
      <div className="filters">
        <InputGroup className="listfind">
          <InputGroupInput
            type="search"
            placeholder="Tìm tên, màu, size, mã"
            aria-label="Tìm sản phẩm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <InputGroupAddon>
            <MagnifyingGlassIcon size={16} />
          </InputGroupAddon>
        </InputGroup>
        <Select value={brand} onValueChange={setBrand}>
          <SelectTrigger variant={brand === 'all' ? 'default' : 'soft'} aria-label="Thương hiệu">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi thương hiệu</SelectItem>
            <SelectSeparator />
            {[...new Set(book.products.map((p) => p.brand))].sort().map((b) => (
              <SelectItem key={b} value={b}>
                {b}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={group} onValueChange={setGroup}>
          <SelectTrigger variant={group === 'all' ? 'default' : 'soft'} aria-label="Nhóm hàng">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi nhóm</SelectItem>
            <SelectSeparator />
            {GROUPS.map((g) => (
              <SelectItem key={g} value={g}>
                {g}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={state} onValueChange={setState}>
          <SelectTrigger variant={state === 'all' ? 'default' : 'soft'} aria-label="Tình trạng">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map(([k, v]) => (
              <SelectItem key={k} value={k}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filtered && (
          <Button
            variant="ghost"
            size="lg"
            className="mx-1 text-muted-foreground"
            onClick={() => {
              setQuery('')
              setGroup('all')
              setBrand('all')
              setState('all')
            }}
          >
            <XIcon size={16} />
            Xoá lọc
          </Button>
        )}
      </div>
      {list.length ? (
        <Table className="goods">
          <TableHeader>
            <TableRow>
              <TableHead>Sản phẩm</TableHead>
              <TableHead>Tình trạng</TableHead>
              {head('depot', 'Trong kho', 'wide')}
              {head('shop', 'Cửa hàng', 'wide')}
              {head('free', 'Có thể bán')}
              {head('days', 'Đủ bán', 'wide extra')}
              {head('price', 'Giá bán', 'wide extra', false)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted(list, sort).map(({ p, t, h }) => (
              <Row key={p.id} t={p} openId={openId} onOpen={onOpen}>
                <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                  <div className="flex items-center gap-3">
                    <Thumb p={p} />
                    <div>
                      <Button variant="inline" size="inline" className="rowbtn">
                        {p.name}
                      </Button>
                      <div className="text-meta text-muted-foreground">
                        {p.brand}, {p.variants.length} phân loại
                      </div>
                    </div>
                  </div>
                </TableHead>
                <TableCell>
                  <Badge variant={COLOR[h.state]}>{h.text}</Badge>
                </TableCell>
                <TableCell className="wide num text-right">
                  <span className="text-muted-foreground">{t.on - t.shop}</span>
                </TableCell>
                <TableCell className="wide num text-right">
                  <span className="text-muted-foreground">{t.shop}</span>
                </TableCell>
                <TableCell className="num text-right">
                  <span className="font-semibold">{t.free}</span>
                </TableCell>
                <TableCell className="wide extra text-right whitespace-nowrap">
                  <span className="text-muted-foreground">{left(daysLeft(t))}</span>
                </TableCell>
                <TableCell className="wide extra money text-right">{dong(p.price)}</TableCell>
              </Row>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="my-6 text-muted-foreground">Không tìm thấy sản phẩm. Thử từ khoá hoặc bộ lọc khác.</p>
      )}
    </>
  )
}

export type StockTask =
  | {
      mode: 'in' | 'count' | 'edit'
      product: string
      supplier?: string
      /** các phân loại đang thiếu của một đơn */ need?: string[]
    }
  | { mode: 'new' }

const MARK = { out: 'Hết', low: 'Sắp hết' } as const
/** Từ số này trở xuống thì mở sẵn mọi màu, nhiều hơn thì gộp lại để khung không dài. */
const FEW_VARIANTS = 6
const some = (sizes: string[]) =>
  sizes.slice(0, 3).join(', ') + (sizes.length > 3 ? ` và ${sizes.length - 3} size khác` : '')

/** Tồn từng phân loại, gộp theo màu. Dòng màu ghi sẵn size nào hết hoặc sắp hết nên không cần mở cũng thấy. */
function VariantTable({ product: p, all }: { product: Product; all: ReturnType<typeof levels> }) {
  const rows = p.variants.map((v) => ({ ...partsOf(v.name), id: v.id, l: all[v.id], s: variantHealth(p, all[v.id]) })),
    colors = [...new Set(rows.map((r) => r.color))],
    grouped = colors.length > 1 && rows.some((r) => r.size)
  const [open, setOpen] = useState(() => (rows.length <= FEW_VARIANTS ? colors : []))
  const line = (r: (typeof rows)[number], label: string) => (
    <tr key={r.id}>
      <th scope="row">
        <span className="state">
          {label}
          {(r.s === 'out' || r.s === 'low') && <em data-state={r.s}>{MARK[r.s]}</em>}
        </span>
      </th>
      <td>{r.l.on - r.l.shop}</td>
      <td>{r.l.shop}</td>
      <td>{r.l.held}</td>
      <td data-state={r.s}>{r.l.free}</td>
    </tr>
  )
  return (
    <table className={cn('mini stocks', grouped && 'bycolor')}>
      <thead>
        <tr>
          <th>{grouped ? 'Màu, size' : 'Phân loại'}</th>
          <th>Kho</th>
          <th>Cửa hàng</th>
          <th>Giữ</th>
          <th>Có thể bán</th>
        </tr>
      </thead>
      {grouped ? (
        colors.map((c, i) => {
          const list = rows.filter((r) => r.color === c),
            on = open.includes(c),
            sum = (f: (l: Level) => number) => list.reduce((n, r) => n + f(r.l), 0),
            sizes = (s: Health) => list.filter((r) => r.s === s).map((r) => r.size)
          return (
            <tbody key={c} id={`mau-${i}`}>
              <tr className="color">
                <th scope="rowgroup">
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={`mau-${i}`}
                    onClick={() => setOpen((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]))}
                  >
                    <CaretRightIcon size={12} weight="bold" aria-hidden="true" />
                    {c}
                  </button>
                  {!on &&
                    (['out', 'low'] as const).map(
                      (s) =>
                        sizes(s).length > 0 && (
                          <em key={s} data-state={s}>
                            {MARK[s]} size {some(sizes(s))}
                          </em>
                        ),
                    )}
                </th>
                <td>{sum((l) => l.on - l.shop)}</td>
                <td>{sum((l) => l.shop)}</td>
                <td>{sum((l) => l.held)}</td>
                <td>{sum((l) => l.free)}</td>
              </tr>
              {on && list.map((r) => line(r, r.size))}
            </tbody>
          )
        })
      ) : (
        <tbody>{p.variants.map((v, i) => line(rows[i], v.name))}</tbody>
      )}
    </table>
  )
}

export function ProductPanel({
  product: p,
  book,
  onClose,
  onOpen,
  onTask,
  onMove,
  onList,
}: {
  product: Product
  book: Book
  onMove: () => void
  onList: () => void
  onClose: () => void
  onOpen: (id: string) => void
  onTask: (t: StockTask) => void
}) {
  const [full, setFull] = useState(false)
  const all = levels(book),
    t = sumLevels(p, all),
    h = productHealth(p, all),
    log = movesOf(book, p)
  return (
    <Panel title={p.name} onClose={onClose}>
      <div className="mt-1 text-display">
        {t.free} <span className="text-base font-normal text-muted-foreground">có thể bán</span>
      </div>
      <div className="flex mt-2 mb-6">
        <Badge variant={COLOR[h.state]}>{h.text}</Badge>
      </div>
      <Button size="lg" className="w-full" onClick={() => onTask({ mode: 'in', product: p.id })}>
        <DownloadSimpleIcon size={16} />
        Nhập hàng
      </Button>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Button variant="secondary" size="lg" className="px-2" onClick={onMove}>
          <ArrowsLeftRightIcon size={16} />
          Chuyển
        </Button>
        <Button variant="secondary" size="lg" className="px-2" onClick={() => onTask({ mode: 'count', product: p.id })}>
          <ClipboardTextIcon size={16} />
          Kiểm kho
        </Button>
        <Button variant="secondary" size="lg" className="px-2" onClick={() => onTask({ mode: 'edit', product: p.id })}>
          <PencilSimpleIcon size={16} />
          Sửa
        </Button>
      </div>
      <VariantTable key={p.id} product={p} all={all} />
      <div className="mt-6 mb-1 text-label">Bày bán ở</div>
      <ul className="lines">
        {CHANNELS.map((c) => {
          const q = onSale(book, c, p, all),
            page = c === 'Web riêng',
            link =
              c === 'Shopee' || c === 'TikTok Shop'
                ? book.market.find((m) => m.channel === c && m.productId === p.id)
                : undefined,
            state = book.listings.find((x) => x.id === p.id)?.state
          return (
            <li key={c}>
              <ChannelIcon c={c} />
              <span>
                {link ? (
                  <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(link.id)}>
                    {c}
                  </Button>
                ) : (
                  c
                )}
                <small className="money">
                  {q === null && !(page && state)
                    ? page
                      ? 'Chưa đăng'
                      : 'Chưa có tin nào nối với sản phẩm này'
                    : page && state !== 'live'
                      ? STATE[state!][0]
                      : dong(priceOn(book, c, p.variants[0].id))}
                </small>
              </span>
              {page && (
                <Button variant="soft" size="sm" onClick={onList}>
                  {state ? 'Sửa trang bán' : 'Đăng lên web'}
                </Button>
              )}
              <b>{q ?? '-'}</b>
            </li>
          )
        })}
      </ul>
      <div className="mt-6 text-label">Giá và thông số</div>
      <dl className="facts full">
        <dt>Giá bán</dt>
        <dd className="money">{dong(p.price)}</dd>
        <dt>Giá vốn</dt>
        <dd className="money">{dong(p.cost)}</dd>
        <dt>Lãi mỗi {unitOf(p.group)}</dt>
        <dd className="money">{dong(p.price - p.cost)}</dd>
        <dt>Thương hiệu</dt>
        <dd>{p.brand}</dd>
        <dt>Mã sản phẩm</dt>
        <dd>{p.sku}</dd>
        <dt>Báo sắp hết khi còn</dt>
        <dd>{p.min} mỗi loại</dd>
        {t.coming > 0 && (
          <>
            <dt>Đang về</dt>
            <dd>{t.coming}</dd>
          </>
        )}
        <dt>Bán 14 ngày qua</dt>
        <dd>{t.sold14}</dd>
        <dt>Đủ bán</dt>
        <dd>{left(daysLeft(t))}</dd>
      </dl>
      <Separator className="my-6" />
      <div className="mb-1 text-label">Lịch sử kho</div>
      {log.length ? (
        <ul className="lines">
          {log.slice(0, full ? 60 : 6).map((m) => (
            <li key={m.id}>
              <span>
                {m.orderId ? (
                  <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(m.orderId)}>
                    {m.note}
                  </Button>
                ) : (
                  m.note
                )}
                <small>
                  {m.name}, {shortDate(m.date)}
                </small>
              </span>
              <b data-in={m.qty > 0 ? '' : undefined}>
                {m.qty > 0 ? '+' : '−'}
                {Math.abs(m.qty)}
              </b>
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-meta text-muted-foreground">Chưa có lần nhập hay xuất nào.</span>
      )}
      {!full && log.length > 6 && (
        <Button variant="link" size="sm" className="mt-3 px-0" onClick={() => setFull(true)}>
          Xem thêm
        </Button>
      )}
    </Panel>
  )
}

const digits = (s: string, n = 9) => Number(s.replace(/\D/g, '').slice(0, n))
export const MoneyField = ({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string
  label: string
  value: number
  onChange: (n: number) => void
  error?: string | false
}) => (
  <div className="field">
    <label className="text-sm font-medium" htmlFor={id}>
      {label}
    </label>
    <InputGroup>
      <InputGroupInput
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value ? value.toLocaleString('vi-VN') : ''}
        onChange={(e) => onChange(digits(e.target.value))}
      />
      <InputGroupAddon align="inline-end">₫</InputGroupAddon>
    </InputGroup>
    {error && <span className="text-meta text-danger">{error}</span>}
  </div>
)
export const Actions = ({ guard, label }: { guard: Leave; label: string }) => {
  const app = useApp()
  return guard.asking ? (
    <LeaveBar guard={guard} />
  ) : (
    <div data-actions="" className="flex justify-end gap-3">
      {/* Trên điện thoại bảng và trang đã có nút đóng. */}
      {!app && (
        <Button variant="secondary" size="lg" type="button" onClick={guard.leave}>
          Huỷ
        </Button>
      )}
      <Button size="lg" type="submit">
        {label}
      </Button>
    </div>
  )
}

/** Nhập hàng hoặc kiểm kho cho từng phân loại. */
export function StockDialog({
  book,
  mode,
  product,
  supplier: from,
  need,
  onClose,
  onReceive,
  onCount,
}: {
  book: Book
  mode: 'in' | 'count'
  product: string
  supplier?: string
  need?: string[]
  onClose: () => void
  onReceive: (r: Receipt) => void
  onCount: (actual: Record<string, number>) => void
}) {
  const all = levels(book)
  const [id, setId] = useState(product)
  const p = book.products.find((x) => x.id === id)!
  // Mở từ một đơn thiếu hàng thì điền sẵn số còn thiếu. Chỉ điền món đang mở, vì món khác có thể lấy từ nhà cung cấp khác.
  const [lacking] = useState(() =>
    Object.fromEntries(
      p.variants.filter((v) => need?.includes(v.id) && lackOf(all[v.id])).map((v) => [v.id, String(lackOf(all[v.id]))]),
    ),
  )
  const [qty, setQty] = useState<Record<string, string>>(lacking)
  const [costs, setCosts] = useState<Record<string, number>>({})
  const termsOf = (x: string) => book.suppliers.find((y) => y.id === x)?.terms ?? 14
  const [supplier, setSupplier] = useState(
    from ??
      (book.suppliers.find((x) => x.supplies.toLowerCase().includes(p.brand.toLowerCase())) ?? book.suppliers[0])?.id ??
      'new',
  )
  const [newName, setNewName] = useState('')
  const [arrived, setArrived] = useState('yes')
  const [note, setNote] = useState('')
  /** danh sách sản phẩm đang mở */ const [choosing, setChoosing] = useState(false)
  const [expected, setExpected] = useState(dayAt(7))
  const [paid, setPaid] = useState(termsOf(supplier) ? 'later' : 'now')
  const [due, setDue] = useState(dayAt(termsOf(supplier) || 14))
  const [tried, setTried] = useState(false)
  const costOf = (x: Product) => costs[x.id] ?? x.cost
  const lines: Line[] = book.products
    .flatMap((x) => x.variants.map((v) => ({ variant: v.id, qty: digits(qty[v.id] ?? '', 5), price: costOf(x) })))
    .filter((l) => l.qty)
  const count = countOf(lines),
    others = [
      ...new Set(lines.map((l) => book.products.find((x) => x.variants.some((v) => v.id === l.variant))!)),
    ].filter((x) => x.id !== id)
  const noName = supplier === 'new' && !newName.trim()
  const actual = Object.fromEntries(p.variants.map((v) => [v.id, qty[v.id] ? digits(qty[v.id], 5) : all[v.id].on]))
  const diff = p.variants.reduce((s, v) => s + actual[v.id] - all[v.id].on, 0),
    /** loại đang bị báo thiếu thì chỉ tính là đã kiểm khi có nhập số */ counted = Object.fromEntries(
      Object.entries(actual).filter(([v]) => qty[v] || !all[v].lost),
    ),
    changed = Object.entries(counted).some(([v, n]) => n !== all[v].on || all[v].lost > 0)
  const isIn = mode === 'in'
  const guard = useLeave(useChanged([Object.entries(qty).filter(([, n]) => n), costs, newName, note]), onClose)
  return (
    <Dialog open onOpenChange={(o) => !o && guard.leave()}>
      <DialogContent app="page" className="sm:max-w-[520px]" aria-describedby={undefined}>
        <DialogTitle>{isIn ? 'Nhập hàng' : 'Kiểm kho'}</DialogTitle>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (!isIn) {
              if (changed) onCount(counted)
            } else if (count && !noName)
              onReceive({
                supplier: supplier === 'new' ? { name: newName.trim() } : supplier,
                lines,
                paid: paid === 'now',
                due,
                arrived: arrived === 'yes',
                expected,
                note: note.trim() || undefined,
              })
          }}
        >
          <div className="flex flex-col gap-4">
            <div className="field">
              <label className="text-sm font-medium" htmlFor="k-product">
                Sản phẩm
              </label>
              <Select
                open={choosing}
                onOpenChange={setChoosing}
                value={id}
                onValueChange={(v) => {
                  setId(v)
                  if (!isIn) setQty({})
                }}
              >
                <SelectTrigger className="w-full" id="k-product">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {book.products.map((x) => (
                    <SelectItem key={x.id} value={x.id}>
                      {x.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isIn && others.length > 0 && (
                <span className="text-meta text-muted-foreground">
                  Cùng đơn:{' '}
                  {others
                    .map(
                      (x) => `${x.name} (${countOf(lines.filter((l) => x.variants.some((v) => v.id === l.variant)))})`,
                    )
                    .join(', ')}
                </span>
              )}
            </div>
            <table className="mini">
              <thead>
                <tr>
                  <th>Phân loại</th>
                  <th>Tổng tồn</th>
                  <th>{isIn ? 'Nhập thêm' : 'Đếm được'}</th>
                </tr>
              </thead>
              <tbody>
                {p.variants.map((v) => (
                  <tr key={v.id}>
                    <th scope="row">
                      {v.name}
                      {isIn && lackOf(all[v.id]) > 0 && (
                        <span className="block text-meta font-normal text-danger">
                          Đang thiếu {lackOf(all[v.id])} cho đơn
                        </span>
                      )}
                      {!isIn && all[v.id].lost > 0 && (
                        <span className="block text-meta font-normal text-danger">
                          Không tìm thấy {all[v.id].lost}, đếm lại loại này
                        </span>
                      )}
                    </th>
                    <td>{all[v.id].on}</td>
                    <td>
                      <Input
                        className="qty h-8 ml-auto w-16 px-1 text-center"
                        inputMode="numeric"
                        aria-label={`${isIn ? 'Nhập thêm' : 'Đếm được'} ${v.name}`}
                        placeholder={isIn ? '0' : String(all[v.id].on)}
                        value={qty[v.id] ?? ''}
                        onChange={(e) => setQty({ ...qty, [v.id]: e.target.value.replace(/\D/g, '').slice(0, 5) })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {p.variants.some((v) => lacking[v.id]) && (
              <span className="-mt-2 text-meta text-muted-foreground">
                Điền sẵn số còn thiếu cho các đơn đang chờ, bạn sửa được.
              </span>
            )}
            {isIn && (
              <Button
                variant="soft"
                size="sm"
                type="button"
                className="-mt-1 self-start"
                onClick={() => setChoosing(true)}
              >
                <PlusIcon size={14} />
                Thêm sản phẩm khác vào đơn nhập này
              </Button>
            )}
            {isIn ? (
              <>
                <div className="two">
                  <MoneyField
                    id="k-cost"
                    label="Giá nhập mỗi món"
                    value={costOf(p)}
                    onChange={(n) => setCosts({ ...costs, [id]: n })}
                  />
                  <div className="field">
                    <label className="text-sm font-medium" htmlFor="k-from">
                      Nhà cung cấp
                    </label>
                    <Select
                      value={supplier}
                      onValueChange={(v) => {
                        setSupplier(v)
                        setPaid(termsOf(v) ? 'later' : 'now')
                        setDue(dayAt(termsOf(v) || 14))
                      }}
                    >
                      <SelectTrigger className="w-full" id="k-from">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {book.suppliers.map((x) => (
                          <SelectItem key={x.id} value={x.id}>
                            {x.name}
                          </SelectItem>
                        ))}
                        <SelectSeparator />
                        <SelectItem value="new">Nhà cung cấp mới</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {supplier === 'new' && (
                    <div className="field" style={{ gridColumn: '1 / -1' }}>
                      <label className="text-sm font-medium" htmlFor="k-name">
                        Tên nhà cung cấp mới
                      </label>
                      <Input id="k-name" maxLength={60} value={newName} onChange={(e) => setNewName(e.target.value)} />
                      {tried && noName && <span className="text-meta text-danger">Nhập tên nhà cung cấp</span>}
                    </div>
                  )}
                  <div className="field">
                    <span className="text-sm font-medium">Hàng</span>
                    <Segmented value={arrived} onValueChange={setArrived}>
                      <SegmentedItem value="yes">Đã về</SegmentedItem>
                      <SegmentedItem value="no">Đặt trước</SegmentedItem>
                    </Segmented>
                  </div>
                  <div className="field">
                    <span className="text-sm font-medium">Thanh toán</span>
                    <Segmented value={paid} onValueChange={setPaid}>
                      <SegmentedItem value="later">Trả sau</SegmentedItem>
                      <SegmentedItem value="now">Đã trả</SegmentedItem>
                    </Segmented>
                  </div>
                  {arrived === 'no' && (
                    <div className="field">
                      <label className="text-sm font-medium" htmlFor="k-when">
                        Hẹn giao
                      </label>
                      <DatePicker id="k-when" value={expected} onChange={setExpected} />
                    </div>
                  )}
                  {paid === 'later' && (
                    <div className="field">
                      <label className="text-sm font-medium" htmlFor="k-due">
                        Hẹn trả
                      </label>
                      <DatePicker id="k-due" value={due} onChange={setDue} />
                    </div>
                  )}
                </div>
                <div className="field">
                  <label className="text-sm font-medium" htmlFor="k-note">
                    Ghi chú
                  </label>
                  <Input
                    id="k-note"
                    maxLength={120}
                    autoComplete="off"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className={cn('text-meta', tried && !count ? 'text-danger' : 'text-muted-foreground')}>
                    {tried && !count
                      ? 'Nhập số lượng cho ít nhất một phân loại'
                      : `${count} món, ${arrived === 'yes' ? 'vào kho ngay' : 'chờ nhận hàng'}, ${paid === 'now' ? 'trừ quỹ ngay' : 'ghi vào Công nợ'}`}
                  </span>
                  <span className="money text-figure">{dong(totalOf(lines))}</span>
                </div>
              </>
            ) : (
              <span className={cn('text-meta', tried && !changed ? 'text-danger' : 'text-muted-foreground')}>
                {changed
                  ? `Lệch ${diff > 0 ? '+' : diff < 0 ? '−' : ''}${Math.abs(diff)} món so với sổ. Phân loại để trống coi như đúng.`
                  : 'Nhập số đếm được ở phân loại bị lệch. Để trống nếu đúng.'}
              </span>
            )}
            <Actions guard={guard} label={isIn ? (arrived === 'yes' ? 'Nhập kho' : 'Đặt hàng') : 'Lưu kiểm kho'} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Nhập nhiều giá trị, mỗi giá trị thành một thẻ xoá được. Enter, dấu phẩy hoặc rời ô là thêm thẻ. */
function ChipField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string
  label: string
  hint: string
  value: string[]
  onChange: (v: string[]) => void
}) {
  const [text, setText] = useState('')
  const add = (s: string) => {
    const next = [...value]
    for (const x of s.split(',').map((y) => y.trim()))
      if (x && !next.some((y) => y.toLowerCase() === x.toLowerCase())) next.push(x)
    setText('')
    if (next.length > value.length) onChange(next)
  }
  return (
    <div className="field">
      <label className="text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      <div className="tagbox">
        {value.map((x) => (
          <span key={x} className="tag">
            {x}
            <button type="button" aria-label={`Bỏ ${x}`} onClick={() => onChange(value.filter((y) => y !== x))}>
              <XIcon size={12} />
            </button>
          </span>
        ))}
        <input
          id={id}
          autoComplete="off"
          maxLength={120}
          aria-describedby={`${id}-hint`}
          value={text}
          onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))}
          onBlur={() => add(text)}
          onKeyDown={(e) => {
            // Đang gõ dấu tiếng Việt thì Enter là của bộ gõ.
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') {
              e.preventDefault()
              add(text)
            } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
          }}
        />
      </div>
      <span className="text-meta text-muted-foreground" id={`${id}-hint`}>
        {hint}
      </span>
    </div>
  )
}

export function ProductDialog({
  product,
  products,
  onClose,
  onSave,
}: {
  product?: Product
  products: Product[]
  onClose: () => void
  onSave: (p: Product) => void
}) {
  const [name, setName] = useState(product?.name ?? '')
  const [sku, setSku] = useState(product?.sku ?? `SP${products.length + 1}`)
  const [group, setGroup] = useState<Group>(product?.group ?? 'Giày')
  const [category, setCategory] = useState(product?.category ?? '')
  const [sports, setSports] = useState(product?.sports ?? [])
  const [gender, setGender] = useState<NonNullable<Product['gender']>>(product?.gender ?? 'Cả hai')
  const [brand, setBrand] = useState(product?.brand ?? '')
  const [price, setPrice] = useState(product?.price ?? 0)
  const [cost, setCost] = useState(product?.cost ?? 0)
  const [min, setMin] = useState(String(product?.min ?? 5))
  const [c, setColors] = useState<string[]>([])
  const [s, setSizes] = useState<string[]>([])
  const [tried, setTried] = useState(false)
  const names =
    c.length && s.length ? c.flatMap((x) => s.map((y) => `${x}, ${y}`)) : c.length ? c : s.length ? s : ['Một loại']
  const categories = [...new Set(products.filter((p) => p.group === group).flatMap((p) => p.category ?? []))]
  const taken = products.some((p) => p.id !== product?.id && p.sku.toLowerCase() === sku.trim().toLowerCase())
  const errors = {
    name: !name.trim() && 'Nhập tên sản phẩm',
    brand: !brand.trim() && 'Nhập thương hiệu',
    sku: !sku.trim() ? 'Nhập mã' : taken && 'Mã này đã dùng',
    price: !price && 'Nhập giá bán',
  }
  const id = product?.id ?? `s${Date.now()}`
  const guard = useLeave(
    useChanged([name, sku, group, category, sports.join(), gender, brand, price, cost, min, c.join(), s.join()]),
    onClose,
  )
  return (
    <Dialog open onOpenChange={(o) => !o && guard.leave()}>
      <DialogContent app="page" className="sm:max-w-[520px]" aria-describedby={undefined}>
        <DialogTitle>{product ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}</DialogTitle>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (!errors.name && !errors.brand && !errors.sku && !errors.price)
              onSave({
                id,
                name: name.trim(),
                brand: brand.trim(),
                sku: sku.trim(),
                group,
                category: category.trim() || undefined,
                sports,
                gender,
                price,
                cost,
                min: digits(min, 4),
                variants:
                  product?.variants ?? names.map((n, i) => ({ id: `${id}.${i}`, name: n, opening: 0, shop: 0 })),
              })
          }}
        >
          <div className="flex flex-col gap-4">
            <div className="field">
              <label className="text-sm font-medium" htmlFor="s-name">
                Tên sản phẩm
              </label>
              <Input
                id="s-name"
                maxLength={80}
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {tried && errors.name && <span className="text-meta text-danger">{errors.name}</span>}
            </div>
            <div className="two">
              <div className="field">
                <label className="text-sm font-medium" htmlFor="s-brand">
                  Thương hiệu
                </label>
                <Input
                  id="s-brand"
                  list="s-brands"
                  maxLength={40}
                  autoComplete="off"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                />
                <datalist id="s-brands">
                  {[...new Set(products.map((x) => x.brand))].map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
                {tried && errors.brand && <span className="text-meta text-danger">{errors.brand}</span>}
              </div>
              <div className="field">
                <label className="text-sm font-medium" htmlFor="s-sku">
                  Mã sản phẩm
                </label>
                <Input
                  id="s-sku"
                  maxLength={20}
                  autoComplete="off"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                />
                {tried && errors.sku && <span className="text-meta text-danger">{errors.sku}</span>}
              </div>
              <div className="field">
                <label className="text-sm font-medium" htmlFor="s-group">
                  Nhóm hàng
                </label>
                <Select
                  value={group}
                  onValueChange={(v) => {
                    setGroup(v as Group)
                    // Danh mục nhỏ thuộc về nhóm hàng cũ nên phải chọn lại.
                    setCategory('')
                  }}
                >
                  <SelectTrigger className="w-full" id="s-group">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GROUPS.map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="field">
                <label className="text-sm font-medium" htmlFor="s-category">
                  Danh mục
                </label>
                <Input
                  id="s-category"
                  list="s-categories"
                  maxLength={30}
                  autoComplete="off"
                  placeholder={categories[0] ?? group}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
                <datalist id="s-categories">
                  {categories.map((x) => (
                    <option key={x} value={x} />
                  ))}
                </datalist>
              </div>
            </div>
            <div className="field" role="group" aria-label="Bộ môn">
              <span className="text-sm font-medium">Bộ môn</span>
              <div className="optrow">
                {SPORTS.map((x) => (
                  <Toggle
                    key={x}
                    className="opt"
                    pressed={sports.includes(x)}
                    onPressedChange={(on) => setSports(SPORTS.filter((y) => (y === x ? on : sports.includes(y))))}
                  >
                    {x}
                  </Toggle>
                ))}
              </div>
            </div>
            <div className="two">
              <MoneyField
                id="s-price"
                label="Giá bán"
                value={price}
                onChange={setPrice}
                error={tried && errors.price}
              />
              <MoneyField id="s-cost" label="Giá vốn" value={cost} onChange={setCost} />
            </div>
            {price > 0 && cost > 0 && (
              <p
                className={cn('-mt-2 text-meta', price < cost ? 'text-danger' : 'text-muted-foreground')}
                role="status"
              >
                {price < cost
                  ? `Giá bán thấp hơn giá vốn, lỗ ${dong(cost - price)} mỗi ${unitOf(group)}`
                  : `Lãi gộp ${dong(price - cost)} mỗi ${unitOf(group)}, bằng ${Math.round(((price - cost) / price) * 100)}% giá bán, chưa trừ phí kênh`}
              </p>
            )}
            {!product && (
              <div className="two">
                <ChipField id="s-colors" label="Màu" hint="Gõ từng màu rồi bấm Enter" value={c} onChange={setColors} />
                <ChipField id="s-sizes" label="Size" hint="Gõ từng size rồi bấm Enter" value={s} onChange={setSizes} />
              </div>
            )}
            <div className="two">
              <div className="field">
                <label className="text-sm font-medium" htmlFor="s-gender">
                  Giới tính
                </label>
                <Select value={gender} onValueChange={(v) => setGender(v as typeof gender)}>
                  <SelectTrigger className="w-full" id="s-gender">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GENDERS.map((x) => (
                      <SelectItem key={x} value={x}>
                        {x === 'Cả hai' ? 'Nam và nữ' : x}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="field">
                <label className="text-sm font-medium" htmlFor="s-min">
                  Báo sắp hết khi mỗi loại còn
                </label>
                <Input
                  id="s-min"
                  inputMode="numeric"
                  value={min}
                  onChange={(e) => setMin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                />
              </div>
            </div>
            {!product && (
              <div className="text-meta text-muted-foreground" role="status">
                <p className="font-medium text-foreground">
                  {c.length && s.length
                    ? `${c.length} màu × ${s.length} size = ${names.length} phân loại`
                    : c.length || s.length
                      ? `${names.length} phân loại, chia theo ${c.length ? 'màu' : 'size'}`
                      : 'Chưa nhập màu và size, sản phẩm sẽ chỉ có một loại'}
                </p>
                {(c.length > 0 || s.length > 0) && (
                  <p className="break-words">
                    {names.slice(0, 6).join(' · ')}
                    {names.length > 6 && ` và ${names.length - 6} loại khác`}
                  </p>
                )}
                <p>Tồn ban đầu bằng 0. Bấm Nhập hàng để thêm số lượng.</p>
              </div>
            )}
            <Actions guard={guard} label="Lưu" />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
