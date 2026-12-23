import { useState } from 'react'
import { cn, matches } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { CopyIcon, MagnifyingGlassIcon, PencilSimpleIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import { Panel } from './Panel'
import { type Book, byDate, dong, millions, offsetOf, shortDate } from './data'
import { type Customer, type CustomerStat, STATUS, TEAM, customerStats, totalOf } from './shop'
import { Name, PageHead, Row, Stats } from './views'

const PAGE = 40
const SEGMENTS = {
  all: 'Mọi khách',
  bulk: 'Đội nhóm',
  back: 'Đã quay lại',
  once: 'Mua một lần',
  returned: 'Từng hoàn, huỷ',
}
type Segment = keyof typeof SEGMENTS
const fits = (s: CustomerStat, g: Segment) =>
  g === 'all' ||
  (g === 'bulk'
    ? s.customer.kind === 'bulk'
    : g === 'back'
      ? s.count > 1
      : g === 'once'
        ? s.count === 1
        : s.returned > 0)
const Kind = ({ s }: { s: CustomerStat }) =>
  s.customer.kind === 'bulk' ? (
    <Badge variant="info">Đội nhóm</Badge>
  ) : s.count >= 5 ? (
    <Badge variant="success">Khách quen</Badge>
  ) : s.count > 1 ? (
    <Badge variant="moving">Quay lại</Badge>
  ) : (
    <Badge>{s.count ? 'Mua một lần' : 'Chưa mua'}</Badge>
  )

export function CustomersView({
  book,
  openId,
  onOpen,
}: {
  book: Book
  openId: string | null
  onOpen: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [segment, setSegment] = useState<Segment>('all')
  const [shown, setShown] = useState(PAGE)
  const all = customerStats(book),
    buyers = all.filter((s) => s.count),
    back = buyers.filter((s) => s.count > 1)
  const list = all.filter(
    (s) =>
      fits(s, segment) &&
      matches(
        `${s.customer.name} ${s.customer.phone} ${s.customer.phone.replace(/ /g, '')} ${s.customer.place}`,
        query,
      ),
  )
  const retail = buyers.filter((s) => s.customer.kind === 'retail'),
    spent = retail.reduce((t, s) => t + s.spent, 0),
    debt = all.reduce((t, s) => t + s.debt, 0),
    late = all.filter((s) => s.late)
  const filtered = query || segment !== 'all'
  return (
    <>
      <PageHead
        title={[
          [1, String(back.length)],
          [4, 'trên'],
          [3, `${buyers.length} khách`],
          [4, 'đã'],
          [2, 'quay lại mua'],
        ]}
        note={
          late.length
            ? `${late.length} đội nhóm quá hẹn trả ${millions(late.reduce((t, s) => t + s.late, 0))}.`
            : 'Không có đội nhóm nào quá hẹn trả.'
        }
      />
      <Stats
        items={[
          ['Khách trong danh sách', String(all.length)],
          ['Mỗi khách lẻ đã mua', millions(retail.length ? spent / retail.length : 0)],
          ['Đội nhóm còn phải trả', millions(debt), late.length > 0],
        ]}
      />
      <div className="filters">
        <InputGroup>
          <InputGroupInput
            type="search"
            placeholder="Tìm tên, số điện thoại, tỉnh thành"
            aria-label="Tìm khách hàng"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setShown(PAGE)
            }}
          />
          <InputGroupAddon>
            <MagnifyingGlassIcon size={16} />
          </InputGroupAddon>
        </InputGroup>
        <Select
          value={segment}
          onValueChange={(v) => {
            setSegment(v as Segment)
            setShown(PAGE)
          }}
        >
          <SelectTrigger variant={segment === 'all' ? 'default' : 'soft'} aria-label="Nhóm khách">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SEGMENTS).map(([k, v]) => (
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
              setSegment('all')
            }}
          >
            <XIcon size={16} />
            Xoá lọc
          </Button>
        )}
      </div>
      {list.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Khách</TableHead>
              <TableHead>Nhóm</TableHead>
              <TableHead className="wide text-right">Số đơn</TableHead>
              <TableHead className="wide">Mua gần nhất</TableHead>
              <TableHead className="wide text-right">Còn phải trả</TableHead>
              <TableHead className="text-right">Đã mua</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.slice(0, shown).map((s) => (
              <Row key={s.customer.id} t={s.customer} openId={openId} onOpen={onOpen}>
                <Name t={s.customer}>
                  <div className="text-meta text-muted-foreground">{s.customer.place || 'Chưa có địa chỉ'}</div>
                </Name>
                <TableCell>
                  <Kind s={s} />
                </TableCell>
                <TableCell className="wide num text-right">{s.count}</TableCell>
                <TableCell className="wide">
                  <span className="text-muted-foreground">
                    {!s.last ? 'Chưa mua' : offsetOf(s.last) ? shortDate(s.last) : 'Hôm nay'}
                  </span>
                </TableCell>
                <TableCell className="wide text-right">
                  <span className={cn('money', s.late ? 'text-danger' : 'text-muted-foreground')}>
                    {s.debt ? millions(s.debt) : '-'}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <span className="money font-semibold">{dong(s.spent)}</span>
                </TableCell>
              </Row>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="my-6 text-muted-foreground">Không tìm thấy khách. Thử từ khoá hoặc nhóm khác.</p>
      )}
      {list.length > shown && (
        <div className="flex mt-4 justify-center">
          <Button variant="secondary" size="lg" onClick={() => setShown(shown + PAGE)}>
            Xem thêm {Math.min(PAGE, list.length - shown)} khách
          </Button>
        </div>
      )}
    </>
  )
}

type PanelProps = {
  customer: Customer
  book: Book
  onClose: () => void
  onOpen: (id: string) => void
  onEdit: () => void
  onOrder: () => void
  onNote: (note: string) => void
  onCopy: (text: string) => void
}
export function CustomerPanel({ customer: c, book, onClose, onOpen, onEdit, onOrder, onNote, onCopy }: PanelProps) {
  const s = customerStats(book).find((x) => x.customer.id === c.id)!,
    debts = book.items
      .filter((t) => !t.done && t.kind === 'in' && t.category === TEAM && t.name === c.name)
      .sort(byDate)
  const [note, setNote] = useState(c.note)
  return (
    <Panel
      title={c.name}
      onClose={onClose}
      actions={
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          aria-label="Sửa khách hàng"
          onClick={onEdit}
        >
          <PencilSimpleIcon size={18} />
        </Button>
      }
    >
      <div className="money mt-1 text-display">{dong(s.spent)}</div>
      <div className="flex mt-2 mb-6">
        <Kind s={s} />
      </div>
      <Button size="lg" className="w-full" onClick={onOrder}>
        <PlusIcon size={16} />
        Tạo đơn cho khách
      </Button>
      <dl className="facts full">
        <dt>Điện thoại</dt>
        <dd>
          {c.phone ? (
            <Button
              variant="inline"
              size="inline"
              className="rowbtn"
              aria-label={`Chép số ${c.phone}`}
              onClick={() => onCopy(c.phone)}
            >
              <div className="flex items-center gap-2">
                {c.phone}
                <CopyIcon size={14} />
              </div>
            </Button>
          ) : (
            'Chưa có'
          )}
        </dd>
        <dt>Địa chỉ</dt>
        <dd>{c.place || 'Chưa có'}</dd>
        <dt>Số đơn</dt>
        <dd>{s.count}</dd>
        <dt>Mỗi đơn trung bình</dt>
        <dd className="money">{s.count ? dong(Math.round(s.spent / s.count)) : '-'}</dd>
        {s.returned > 0 && (
          <>
            <dt>Hoàn, huỷ</dt>
            <dd>{s.returned} đơn</dd>
          </>
        )}
      </dl>
      {debts.length > 0 && (
        <>
          <div className="mt-6 mb-1 text-label">Còn phải trả</div>
          <ul className="lines">
            {debts.map((t) => {
              const late = -offsetOf(t.date)
              return (
                <li key={t.id}>
                  <span>
                    <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(t.id)}>
                      Hẹn trả {shortDate(t.date)}
                    </Button>
                    {late > 0 && (
                      <small>
                        <em>Quá {late} ngày</em>
                      </small>
                    )}
                  </span>
                  <b className="money">{dong(t.amount)}</b>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <div className="field" style={{ marginTop: 20 }}>
        <label className="text-sm font-medium" htmlFor="k-note">
          Ghi chú
        </label>
        <Textarea
          id="k-note"
          rows={3}
          maxLength={300}
          placeholder="Size giày, size áo, brand hay mua"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        {note !== c.note && (
          <div className="flex mt-1 justify-end">
            <Button variant="soft" size="sm" onClick={() => onNote(note)}>
              Lưu ghi chú
            </Button>
          </div>
        )}
      </div>
      <div className="mt-6 mb-1 text-label">Đơn hàng</div>
      {s.orders.length ? (
        <ul className="lines">
          {s.orders.slice(0, 8).map((o) => (
            <li key={o.id}>
              <span>
                <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(o.id)}>
                  {o.code}
                </Button>
                <small>
                  {shortDate(o.date)}, {STATUS[o.status].label.toLowerCase()}
                </small>
              </span>
              <b className="money">{dong(totalOf(o.lines))}</b>
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-meta text-muted-foreground">Chưa có đơn nào.</span>
      )}
      {s.orders.length > 8 && <p className="mt-2 text-meta text-muted-foreground">và {s.orders.length - 8} đơn khác</p>}
    </Panel>
  )
}

export function CustomerDialog({
  customer,
  names,
  onClose,
  onSave,
}: {
  customer?: Customer
  names: string[]
  onClose: () => void
  onSave: (c: Customer) => void
}) {
  const [v, setV] = useState<Customer>(
    customer ?? { id: `k${Date.now()}`, name: '', phone: '', place: '', kind: 'retail', note: '' },
  )
  const [tried, setTried] = useState(false)
  const name = v.name.trim(),
    error = !name
      ? 'Nhập tên khách'
      : names.some((n) => n.toLowerCase() === name.toLowerCase()) && 'Đã có khách tên này'
  const field = (id: 'name' | 'phone' | 'place', label: string) => (
    <div className="field">
      <label className="text-sm font-medium" htmlFor={`c-${id}`}>
        {label}
      </label>
      <Input
        id={`c-${id}`}
        maxLength={80}
        autoComplete="off"
        value={v[id]}
        onChange={(e) => setV({ ...v, [id]: e.target.value })}
      />
      {id === 'name' && tried && error && <span className="text-meta text-danger">{error}</span>}
    </div>
  )
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px]" aria-describedby={undefined}>
        <DialogTitle className="text-heading">{customer ? 'Sửa khách hàng' : 'Thêm khách'}</DialogTitle>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (!error) onSave({ ...v, name })
          }}
        >
          <div className="flex flex-col gap-4">
            <Segmented value={v.kind} onValueChange={(k) => setV({ ...v, kind: k as Customer['kind'] })}>
              <SegmentedItem value="retail">Khách lẻ</SegmentedItem>
              <SegmentedItem value="bulk">Đội nhóm</SegmentedItem>
            </Segmented>
            {field('name', 'Tên')}
            <div className="two">
              {field('phone', 'Điện thoại')}
              {field('place', 'Địa chỉ')}
            </div>
            <div className="flex mt-2 justify-end gap-3">
              <Button variant="secondary" size="lg" type="button" onClick={onClose}>
                Huỷ
              </Button>
              <Button size="lg" type="submit">
                Lưu
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
