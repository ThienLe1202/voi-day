import { useState } from 'react'
import { matches } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ArrowsLeftRightIcon, CashRegisterIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import { Panel } from './Panel'
import { Pager, pageOf } from './Pager'
import { COLOR, Thumb } from './Products'
import { Photo } from './Sell'
import { depot } from './channels'
import { type Book, dong } from './data'
import { barcodeOf } from './scanner'
import { GROUPS, type Product, levels, productHealth, sumLevels } from './shop'
import { PageHead, Row } from './views'
import { Cell, ListEmpty, ListFilter, ListGroup, ScreenHead, SearchField, useApp } from '@/components/mobile'

type StockState = 'all' | 'low' | 'out'
const STATES: [StockState, string][] = [
  ['all', 'Tất cả'],
  ['low', 'Sắp hết'],
  ['out', 'Có loại hết hàng'],
]

/** Tồn kho cho nhân viên: hàng ở đâu, còn bao nhiêu, giá bán. Không có giá vốn, doanh số hay nhà cung cấp. */
export function StaffStockView({
  book,
  openId,
  onOpen,
}: {
  book: Book
  openId: string | null
  onOpen: (id: string) => void
}) {
  const app = useApp()
  const [query, setQuery] = useState('')
  const [brand, setBrand] = useState('all')
  const [group, setGroup] = useState('all')
  const [state, setState] = useState<StockState>('all')
  const [page, setPage] = useState(0)
  const turn =
    <T,>(put: (v: T) => void) =>
    (v: T) => {
      put(v)
      setPage(0)
    }
  const all = levels(book)
  const base = book.products.filter(
      (p) =>
        (group === 'all' || p.group === group) &&
        (brand === 'all' || p.brand === brand) &&
        (!query.trim() ||
          p.variants.some((v) => matches(`${p.sku} ${p.brand} ${p.name} ${v.name} ${barcodeOf(v.id)}`, query))),
    ),
    inState = (s: StockState) => base.filter((p) => s === 'all' || productHealth(p, all).state === s),
    list = inState(state)
  if (app)
    return (
      <>
        <ScreenHead title="Tồn kho" />
        <SearchField
          placeholder="Tìm tên, màu, size hoặc quét mã"
          aria-label="Tìm sản phẩm"
          value={query}
          onSearch={turn(setQuery)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && query.trim() && list[0]) onOpen(list[0].id)
          }}
        />
        <ListFilter
          title="Lọc sản phẩm"
          result={`${list.length} sản phẩm`}
          main={{
            label: 'Tình trạng',
            items: STATES.map(([id, label]) => ({ id, label, count: inState(id).length })),
            value: state,
            onChange: turn((v) => setState(v as StockState)),
          }}
          more={[
            {
              label: 'Nhóm hàng',
              items: ['all', ...GROUPS].map((g) => ({ id: g, label: g === 'all' ? 'Mọi nhóm' : g })),
              value: group,
              onChange: turn(setGroup),
            },
            {
              label: 'Thương hiệu',
              items: [
                { id: 'all', label: 'Mọi thương hiệu' },
                ...[...new Set(book.products.map((p) => p.brand))].sort().map((b) => ({ id: b, label: b })),
              ],
              value: brand,
              onChange: turn(setBrand),
            },
          ]}
        />
        {list.length ? (
          <ListGroup>
            {pageOf(list, page).map((p) => {
              const t = sumLevels(p, all),
                h = productHealth(p, all)
              return (
                <Cell
                  key={p.id}
                  media={<Thumb p={p} />}
                  title={p.name}
                  note={<span className="money">{dong(p.price)}</span>}
                  noteEnd={(h.state === 'out' || h.state === 'low') && <Badge variant={COLOR[h.state]}>{h.text}</Badge>}
                  foot={<span>Trong kho {depot(t)}</span>}
                  badges={
                    <span className="m-stock">
                      <b data-state={t.shop ? undefined : 'out'}>{t.shop}</b> tại quầy
                    </span>
                  }
                  onPress={() => onOpen(p.id)}
                />
              )
            })}
          </ListGroup>
        ) : (
          <ListEmpty
            text="Không tìm thấy sản phẩm nào."
            onClear={() => {
              setQuery('')
              setBrand('all')
              setGroup('all')
              setState('all')
            }}
          />
        )}
        <Pager page={page} total={list.length} unit="sản phẩm" onPage={setPage} />
      </>
    )
  return (
    <>
      <PageHead title="Tồn kho" note="Xem món khách hỏi còn ở cửa hàng hay trong kho." />
      <div className="filters">
        <InputGroup>
          <InputGroupInput
            type="search"
            placeholder="Tìm tên, màu, size hoặc quét mã"
            aria-label="Tìm sản phẩm"
            value={query}
            onChange={(e) => turn(setQuery)(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim() && list[0]) onOpen(list[0].id)
            }}
          />
          <InputGroupAddon>
            <MagnifyingGlassIcon size={16} />
          </InputGroupAddon>
        </InputGroup>
        <Select value={state} onValueChange={turn((v: string) => setState(v as StockState))}>
          <SelectTrigger variant={state === 'all' ? 'default' : 'soft'} aria-label="Tình trạng">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATES.map(([id, label]) => (
              <SelectItem key={id} value={id}>
                {id === 'all' ? 'Mọi tình trạng' : label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={brand} onValueChange={turn(setBrand)}>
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
        <Select value={group} onValueChange={turn(setGroup)}>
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
      </div>
      {list.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sản phẩm</TableHead>
              <TableHead className="text-right">Cửa hàng</TableHead>
              <TableHead className="text-right">Trong kho</TableHead>
              <TableHead className="wide text-right">Có thể bán</TableHead>
              <TableHead className="wide text-right">Giá bán</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageOf(list, page).map((p) => {
              const t = sumLevels(p, all)
              return (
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
                  <TableCell className="num text-right font-semibold">
                    <span data-state={t.shop ? undefined : 'out'}>{t.shop}</span>
                  </TableCell>
                  <TableCell className="num text-right">
                    <span className="text-muted-foreground">{depot(t)}</span>
                  </TableCell>
                  <TableCell className="wide num text-right">{t.free}</TableCell>
                  <TableCell className="wide money text-right">{dong(p.price)}</TableCell>
                </Row>
              )
            })}
          </TableBody>
        </Table>
      ) : (
        <p className="my-6 text-muted-foreground">Không tìm thấy sản phẩm. Thử từ khoá hoặc bộ lọc khác.</p>
      )}
      <Pager page={page} total={list.length} unit="sản phẩm" onPage={setPage} />
    </>
  )
}

export function StaffStockPanel({
  product: p,
  book,
  canSell,
  onClose,
  onAdd,
  onMove,
}: {
  product: Product
  book: Book
  canSell: boolean
  onClose: () => void
  onAdd: () => void
  onMove: () => void
}) {
  const all = levels(book),
    t = sumLevels(p, all)
  return (
    <Panel title={p.name} onClose={onClose}>
      <div className="money mt-1 text-display">{dong(p.price)}</div>
      <p className="mt-2 mb-6 text-meta text-muted-foreground">
        {p.sku}, {p.brand}
      </p>
      <Photo p={p} className="aspect-[5/3] max-h-80" />
      <Button size="lg" className="mt-4 w-full" disabled={!canSell || t.free <= 0} onClick={onAdd}>
        <CashRegisterIcon size={16} />
        Thêm vào giỏ
      </Button>
      <Button variant="secondary" size="lg" className="mt-2 w-full" disabled={depot(t) <= 0} onClick={onMove}>
        <ArrowsLeftRightIcon size={16} />
        Lấy từ kho ra cửa hàng
      </Button>
      {!canSell && <p className="mt-2 text-meta text-muted-foreground">Cần mở ca của bạn rồi mới bán được.</p>}
      <table className="mini mt-6">
        <thead>
          <tr>
            <th>Phân loại</th>
            <th>Cửa hàng</th>
            <th>Kho</th>
            <th>Có thể bán</th>
          </tr>
        </thead>
        <tbody>
          {p.variants.map((v) => {
            const l = all[v.id]
            return (
              <tr key={v.id}>
                <th scope="row">
                  {v.name}
                  {l.held > 0 && <small>Đang giữ {l.held}</small>}
                </th>
                <td data-state={l.shop ? undefined : 'out'}>{l.shop}</td>
                <td>{depot(l)}</td>
                <td data-state={l.free > 0 ? undefined : 'out'}>{Math.max(0, l.free)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Panel>
  )
}
