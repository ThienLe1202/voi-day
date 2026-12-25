import { useState } from 'react'
import { matches } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { ChannelIcon } from './Channels'
import { summary } from './Orders'
import { type Book, offsetOf, shortDate } from './data'
import { STATUS, type Status, findVariant, lateOrders } from './shop'
import { PageHead, Row } from './views'
import { Cell, ListFilter, ListGroup, ScreenHead, SearchField, useApp } from '@/components/mobile'
import { Thumb } from './Products'

const PAGE = 40

/** Nhân viên tra mọi đơn để trả lời khách. Chỉ xem, không có doanh thu hay phí kênh. */
export function StaffOrdersView({ book, onOpen }: { book: Book; onOpen: (code: string) => void }) {
  const app = useApp()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<Status | 'all'>('all')
  const [shown, setShown] = useState(PAGE)
  const late = lateOrders(book)
  const hits = book.orders.filter((o) =>
      matches(
        `${o.code} ${o.customer} ${book.customers.find((c) => c.id === o.customerId)?.phone.replace(/ /g, '') ?? ''} ${o.lines
          .map((l) => {
            const f = findVariant(book, l.variant)
            return `${f.product.name} ${f.variant.name} ${f.product.sku}`
          })
          .join(' ')}`,
        query,
      ),
    ),
    list = hits.filter((o) => status === 'all' || o.status === status)
  if (app)
    return (
      <>
        <ScreenHead title="Tra đơn hàng" />
        <SearchField
          placeholder="Mã đơn, tên khách, số điện thoại"
          aria-label="Tìm đơn hàng"
          value={query}
          onSearch={(v) => {
            setQuery(v)
            setShown(PAGE)
          }}
        />
        <ListFilter
          main={{
            label: 'Trạng thái đơn',
            items: [
              { id: 'all', label: 'Tất cả', count: hits.length },
              ...(Object.keys(STATUS) as Status[]).map((s) => ({
                id: s as string,
                label: STATUS[s].label,
                count: hits.filter((o) => o.status === s).length,
              })),
            ],
            value: status,
            onChange: (v) => {
              setStatus(v as Status | 'all')
              setShown(PAGE)
            },
          }}
        />
        {list.length ? (
          <ListGroup>
            {list.slice(0, shown).map((o) => {
              const s = summary(book, o),
                first = findVariant(book, o.lines[0].variant)
              return (
                <Cell
                  key={o.id}
                  media={<Thumb p={first.product} color={first.variant.name} />}
                  title={o.customer}
                  value={
                    <span className="font-normal text-muted-foreground">
                      {offsetOf(o.date) ? shortDate(o.date) : 'Hôm nay'}
                    </span>
                  }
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
                      {status === 'all' && <Badge variant={STATUS[o.status].badge}>{STATUS[o.status].label}</Badge>}
                    </>
                  }
                  onPress={() => onOpen(o.code)}
                />
              )
            })}
            {list.length > shown && (
              <li>
                <button type="button" className="m-more" onClick={() => setShown(shown + PAGE)}>
                  Xem thêm {Math.min(PAGE, list.length - shown)} đơn
                </button>
              </li>
            )}
          </ListGroup>
        ) : (
          <p className="m-empty">Không tìm thấy đơn nào.</p>
        )}
      </>
    )
  return (
    <>
      <PageHead title="Tra đơn hàng" note="Xem đơn đang ở đâu để trả lời khách." />
      <div className="filters flex-nowrap">
        <InputGroup>
          <InputGroupInput
            type="search"
            placeholder="Mã đơn, tên khách, số điện thoại"
            aria-label="Tìm đơn hàng"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setShown(PAGE)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim() && list.length === 1) onOpen(list[0].code)
            }}
          />
          <InputGroupAddon>
            <MagnifyingGlassIcon size={16} />
          </InputGroupAddon>
        </InputGroup>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as Status | 'all')
            setShown(PAGE)
          }}
        >
          <SelectTrigger variant={status === 'all' ? 'default' : 'soft'} aria-label="Trạng thái">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi trạng thái</SelectItem>
            <SelectSeparator />
            {(Object.keys(STATUS) as Status[]).map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS[s].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {list.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Đơn</TableHead>
              <TableHead className="wide">Sản phẩm</TableHead>
              <TableHead className="wide">Kênh</TableHead>
              <TableHead className="wide">Ngày đặt</TableHead>
              <TableHead className="text-right">Trạng thái</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.slice(0, shown).map((o) => {
              const s = summary(book, o)
              return (
                <Row key={o.id} t={o} openId={null} onOpen={() => onOpen(o.code)}>
                  <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                    <Button variant="inline" size="inline" className="rowbtn">
                      {o.code}
                    </Button>
                    <div className="text-meta text-muted-foreground">{o.customer}</div>
                  </TableHead>
                  <TableCell className="wide">
                    {s.text}
                    {s.more && <div className="text-meta text-muted-foreground">{s.more}</div>}
                  </TableCell>
                  <TableCell className="wide">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <ChannelIcon c={o.channel} />
                      {o.channel}
                    </span>
                  </TableCell>
                  <TableCell className="wide">
                    <span className="text-muted-foreground">{offsetOf(o.date) ? shortDate(o.date) : 'Hôm nay'}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant={STATUS[o.status].badge}>{STATUS[o.status].label}</Badge>
                    {late.has(o.id) && <div className="mt-1 text-meta text-danger">Trễ {late.get(o.id)} ngày</div>}
                  </TableCell>
                </Row>
              )
            })}
          </TableBody>
        </Table>
      ) : (
        <p className="my-6 text-muted-foreground">Không tìm thấy đơn nào.</p>
      )}
      {list.length > shown && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" size="lg" onClick={() => setShown(shown + PAGE)}>
            Xem thêm {Math.min(PAGE, list.length - shown)} đơn
          </Button>
        </div>
      )}
    </>
  )
}
