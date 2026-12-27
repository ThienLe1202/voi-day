import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { cn, matches } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Toggle } from '@/components/ui/toggle'
import { Textarea } from '@/components/ui/textarea'
import {
  CaretDownIcon,
  CaretUpIcon,
  CopyIcon,
  HandCoinsIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PhoneIcon,
  PlusIcon,
} from '@phosphor-icons/react'
import { reminder } from './ItemDialog'
import { useChanged, useLeave } from './Leave'
import { Pager, pageOf } from './Pager'
import { Panel } from './Panel'
import { Actions } from './Products'
import { Roll } from './Roll'
import { type Book, byDate, dong, millions, offsetOf, shortDate } from './data'
import { type Customer, type CustomerStat, STATUS, TEAM, customerStats, totalOf } from './shop'
import { Name, PageHead, type Phrase, Row } from './views'

export const SEGMENTS = {
  all: 'Mọi khách',
  bulk: 'Đội nhóm',
  back: 'Đã quay lại',
  once: 'Mua một lần',
  none: 'Chưa mua',
  returned: 'Từng hoàn, huỷ',
}
export type Segment = keyof typeof SEGMENTS
export const fits = (s: CustomerStat, g: Segment) =>
  g === 'all' ||
  (g === 'bulk'
    ? s.customer.kind === 'bulk'
    : g === 'back'
      ? s.count > 1
      : g === 'once'
        ? s.count === 1
        : g === 'none'
          ? !s.count
          : s.returned > 0)
export const Kind = ({ s }: { s: CustomerStat }) =>
  s.customer.kind === 'bulk' ? (
    <Badge variant="info">Đội nhóm</Badge>
  ) : s.count >= 5 ? (
    <Badge variant="success">Khách quen</Badge>
  ) : s.count > 1 ? (
    <Badge>Quay lại</Badge>
  ) : (
    <Badge>{s.count ? 'Mua một lần' : 'Chưa mua'}</Badge>
  )

/** Có đội nhóm quá hẹn thì tiêu đề nói việc đó trước, không thì nói tỉ lệ khách quay lại. */
export function customerTitle(all: CustomerStat[]): Phrase {
  const late = all.filter((s) => s.late),
    buyers = all.filter((s) => s.count)
  return late.length
    ? [
        [3, `${late.length} đội nhóm`],
        [2, 'quá hẹn trả'],
        [1, millions(late.reduce((t, s) => t + s.late, 0))],
      ]
    : [
        [1, String(buyers.filter((s) => s.count > 1).length)],
        [4, 'trên'],
        [3, `${buyers.length} khách`],
        [4, 'đã'],
        [2, 'quay lại mua'],
      ]
}

type SortKey = 'due' | 'count' | 'last' | 'debt' | 'spent'
type Sort = { key: SortKey; up: boolean }
/** Đội nhóm xếp theo hạn trả gần nhất, các nhóm khác theo số tiền đã mua. */
const firstSort = (g: Segment): Sort => (g === 'bulk' ? { key: 'due', up: true } : { key: 'spent', up: false })
const sorted = (list: CustomerStat[], { key, up }: Sort) =>
  list.toSorted((a, b) => {
    // Khách chưa có ngày (không nợ, chưa mua) luôn nằm cuối, dù xếp chiều nào.
    if (!a[key] !== !b[key]) return a[key] ? -1 : 1
    const d = a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0
    return (up ? d : -d) || b.spent - a.spent
  })
const lateDays = (s: CustomerStat) => (s.due ? Math.max(0, -offsetOf(s.due)) : 0)
const lastBuy = (s: CustomerStat) => (!s.last ? 'Chưa mua' : offsetOf(s.last) ? shortDate(s.last) : 'Hôm nay')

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
  const [sort, setSort] = useState(firstSort('all'))
  const [page, setPage] = useState(0)
  /** chỉ xem khách đang quá hẹn trả */ const [overdue, setOverdue] = useState(false)
  const body = useRef<HTMLTableSectionElement>(null)
  const all = customerStats(book),
    buyers = all.filter((s) => s.count),
    group = all.filter((s) => fits(s, segment)),
    lates = group.filter((s) => s.late)
  const list = sorted(
    (overdue ? lates : group).filter((s) =>
      matches(
        `${s.customer.name} ${s.customer.phone} ${s.customer.phone.replace(/ /g, '')} ${s.customer.place}`,
        query,
      ),
    ),
    sort,
  )
  const total = (g: CustomerStat[], k: 'spent' | 'count' | 'debt' | 'late') => g.reduce((t, s) => t + s[k], 0)
  const paying = group.filter((s) => s.count).length,
    back = buyers.filter((s) => s.count > 1).length
  const names = Object.entries(SEGMENTS) as [Segment, string][]
  const bulk = segment === 'bulk'

  // Đóng khung chi tiết thì tiêu điểm về đúng khách vừa xem, kể cả khi đã đổi khách lúc khung đang mở.
  const seen = useRef(openId)
  useEffect(() => {
    const was = seen.current
    seen.current = openId
    if (was && !openId)
      body.current?.querySelector<HTMLElement>(`[data-id="${was}"] .rowbtn`)?.focus({ preventScroll: true })
  }, [openId])
  /** Mũi tên lên, xuống đi qua từng khách. Khung chi tiết đang mở thì đổi theo. */
  const walk = (e: KeyboardEvent<HTMLElement>) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>('.rowbtn')],
      next = rows[rows.indexOf(e.target as HTMLElement) + step]
    if (!next) return
    e.preventDefault()
    next.focus()
    if (openId) next.click()
  }
  const pick = (g: Segment) => {
    setSegment(g)
    setSort(firstSort(g))
    setPage(0)
    setOverdue(false)
  }
  const head = (key: SortKey, label: string, className = '', upFirst = false) => {
    const on = sort.key === key,
      Icon = on && sort.up ? CaretUpIcon : CaretDownIcon
    return (
      <TableHead className={className} aria-sort={on ? (sort.up ? 'ascending' : 'descending') : undefined}>
        <button
          className="sorter"
          data-on={on ? '' : undefined}
          onClick={() => {
            setSort({ key, up: on ? !sort.up : upFirst })
            setPage(0)
          }}
        >
          {label}
          <Icon size={12} weight="bold" aria-hidden="true" />
        </button>
      </TableHead>
    )
  }
  const figure = (label: string, text: string, alert = false) => (
    <div>
      <div className="text-meta text-muted-foreground">{label}</div>
      <Roll text={text} className={cn('text-figure', alert && 'text-danger')} />
    </div>
  )
  const note = `${back} trên ${buyers.length} khách đã mua có quay lại mua tiếp. ${all.length - buyers.length} khách còn lại chưa có đơn nào thành công.`
  return (
    <>
      <PageHead
        title={customerTitle(all)}
        note={all.some((s) => s.late) ? note : 'Không có đội nhóm nào quá hẹn trả.'}
      />
      <Segmented
        className="slide mb-4"
        value={segment}
        onValueChange={(v) => pick(v as Segment)}
        aria-label="Nhóm khách"
        style={{ '--n': names.length, '--at': names.findIndex(([g]) => g === segment) } as CSSProperties}
      >
        {names.map(([g, label]) => (
          <SegmentedItem key={g} value={g}>
            {label}
            <span className="count">{all.filter((s) => fits(s, g)).length}</span>
          </SegmentedItem>
        ))}
      </Segmented>
      <div className="stats groupstats">
        {figure('Đã mua', millions(total(group, 'spent')))}
        {figure('Số đơn', String(total(group, 'count')))}
        {figure('TB mỗi khách đã mua', millions(paying ? total(group, 'spent') / paying : 0))}
        {figure('Còn phải trả', millions(total(group, 'debt')), total(group, 'late') > 0)}
      </div>
      <div className="filters">
        <InputGroup className="listfind">
          <InputGroupInput
            type="search"
            placeholder="Tìm tên, số điện thoại, tỉnh thành"
            aria-label="Tìm khách hàng"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(0)
            }}
          />
          <InputGroupAddon>
            <MagnifyingGlassIcon size={16} />
          </InputGroupAddon>
        </InputGroup>
        {lates.length > 0 && (
          <Toggle
            variant="outline"
            size="lg"
            className="data-[state=on]:border-destructive data-[state=on]:bg-danger-soft data-[state=on]:text-badge-danger-text"
            pressed={overdue}
            onPressedChange={(on) => {
              setOverdue(on)
              setSort(on ? { key: 'due', up: true } : firstSort(segment))
              setPage(0)
            }}
          >
            Quá hẹn trả
            <span className="num">{lates.length}</span>
          </Toggle>
        )}
        <span className="sr-only" role="status">
          {query && `${list.length} khách khớp`}
        </span>
      </div>
      {list.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Khách</TableHead>
              {bulk ? head('due', 'Hẹn trả', '', true) : <TableHead>Nhóm</TableHead>}
              {head('last', 'Mua gần nhất', 'wide')}
              {head('count', 'Số đơn', 'wide text-right')}
              {bulk && head('debt', 'Còn phải trả', 'text-right')}
              {head('spent', 'Đã mua', 'text-right')}
            </TableRow>
          </TableHeader>
          <TableBody ref={body} key={segment} className="grouprows" onKeyDown={walk}>
            {pageOf(list, page).map((s) => (
              <Row key={s.customer.id} t={s.customer} openId={openId} onOpen={onOpen}>
                <Name t={s.customer}>
                  <div className="text-meta text-muted-foreground">
                    <span className="whitespace-nowrap">{s.customer.place || 'Chưa có địa chỉ'}</span>
                    {!bulk && s.debt > 0 && (
                      <span className={cn('money', s.late && 'text-danger')}>
                        {s.late ? `, quá hẹn trả ${dong(s.late)}` : `, còn phải trả ${dong(s.debt)}`}
                      </span>
                    )}
                  </div>
                </Name>
                <TableCell>
                  {!bulk ? (
                    <Kind s={s} />
                  ) : s.due ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="num">{shortDate(s.due)}</span>
                      {lateDays(s) > 0 && <Badge variant="danger">Quá {lateDays(s)} ngày</Badge>}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">Đã trả đủ</span>
                  )}
                </TableCell>
                <TableCell className="wide num text-muted-foreground">{lastBuy(s)}</TableCell>
                <TableCell className="wide num text-right">{s.count}</TableCell>
                {bulk && (
                  <TableCell className="text-right">
                    <span className={cn('money font-semibold', s.late && 'text-danger')}>{dong(s.debt)}</span>
                  </TableCell>
                )}
                <TableCell className="text-right">
                  <span className={cn('money', !bulk && 'font-semibold')}>{dong(s.spent)}</span>
                </TableCell>
              </Row>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="my-10 flex flex-col items-center gap-3 text-center">
          <p className="text-muted-foreground">
            {query ? `Không có khách nào khớp "${query}" trong nhóm ${SEGMENTS[segment]}.` : 'Nhóm này chưa có khách.'}
          </p>
          {query && (
            <div className="flex gap-3">
              {segment !== 'all' && (
                <Button variant="soft" size="lg" onClick={() => pick('all')}>
                  Tìm trong mọi khách
                </Button>
              )}
              <Button variant="secondary" size="lg" onClick={() => setQuery('')}>
                Xoá từ khoá
              </Button>
            </div>
          )}
        </div>
      )}
      <Pager page={page} total={list.length} unit="khách" onPage={setPage} />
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
  onRemind: (id: string, text: string) => void
  onNote: (note: string) => void
  onCopy: (text: string) => void
}
/** Đổi khách thì khung đứng yên, chỉ nội dung thay, nên nút Tạo đơn luôn ở một chỗ. */
export function CustomerPanel({
  customer: c,
  book,
  onClose,
  onOpen,
  onEdit,
  onOrder,
  onRemind,
  onNote,
  onCopy,
}: PanelProps) {
  const s = customerStats(book).find((x) => x.customer.id === c.id)!,
    debts = book.items
      .filter((t) => !t.done && t.kind === 'in' && t.category === TEAM && t.name === c.name)
      .sort(byDate)
  const fact = (label: string, value: ReactNode) => (
    <div>
      <dt>{label}</dt>
      <dd className="money">{value}</dd>
    </div>
  )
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
      <div className="mt-1 flex h-6 items-center gap-2 text-meta text-muted-foreground">
        <Kind s={s} />
        <span className="truncate">{c.place || 'Chưa có địa chỉ'}</span>
      </div>
      <div className="mt-5 text-meta text-muted-foreground">Đã mua</div>
      <div className="money text-display">{dong(s.spent)}</div>
      <dl className="trio">
        {fact('Số đơn', s.count)}
        {fact('Mỗi đơn', s.count ? millions(s.spent / s.count) : '-')}
        {fact('Gần nhất', lastBuy(s))}
      </dl>
      <Button size="lg" className="mt-5 w-full" onClick={onOrder}>
        <PlusIcon size={16} />
        Tạo đơn cho khách
      </Button>
      {debts.map((t) => {
        const late = -offsetOf(t.date),
          deposit = book.orders.find((o) => o.itemId === t.id)?.deposit?.amount
        return (
          <section key={t.id} className="owe">
            <div className="flex items-baseline justify-between gap-3">
              <span>Còn phải trả</span>
              <b className="money">{dong(t.amount)}</b>
            </div>
            <p>
              Hẹn {shortDate(t.date)}
              {late > 0 && <em>, quá {late} ngày</em>}
              {t.reminded && `. Đã nhắc ${offsetOf(t.reminded) ? shortDate(t.reminded) : 'hôm nay'}`}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="soft" onClick={() => onRemind(t.id, reminder(t, deposit))}>
                <CopyIcon size={15} />
                Chép lời nhắc
              </Button>
              {c.phone && (
                <Button variant="secondary" asChild>
                  <a href={`tel:${c.phone.replace(/\s/g, '')}`}>
                    <PhoneIcon size={15} />
                    Gọi
                  </a>
                </Button>
              )}
              <Button variant="secondary" onClick={() => onOpen(t.id)}>
                <HandCoinsIcon size={15} />
                Thu tiền
              </Button>
            </div>
          </section>
        )
      })}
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
        {s.returned > 0 && (
          <>
            <dt>Hoàn, huỷ</dt>
            <dd>{s.returned} đơn</dd>
          </>
        )}
      </dl>
      <NoteField key={c.id} note={c.note} onNote={onNote} />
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

function NoteField({ note, onNote }: { note: string; onNote: (note: string) => void }) {
  const [text, setText] = useState(note),
    [saved, setSaved] = useState(note),
    box = useRef<HTMLTextAreaElement>(null)
  // Ghi chú đổi từ bên ngoài, ví dụ bấm Hoàn tác, thì ô nhập theo.
  if (saved !== note) {
    setSaved(note)
    setText(note)
  }
  return (
    <div className="field mt-6">
      <label className="text-sm font-medium" htmlFor="k-note">
        Ghi chú
      </label>
      <Textarea
        ref={box}
        id="k-note"
        rows={3}
        maxLength={300}
        placeholder="Size giày, size áo, thương hiệu hay mua"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {text !== note && (
        <div className="flex mt-1 justify-end">
          <Button
            variant="soft"
            size="sm"
            onClick={() => {
              box.current?.focus()
              onNote(text)
            }}
          >
            Lưu ghi chú
          </Button>
        </div>
      )}
    </div>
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
  const guard = useLeave(useChanged(v), onClose)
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
    <Dialog open onOpenChange={(o) => !o && guard.leave()}>
      <DialogContent className="sm:max-w-[480px]" aria-describedby={undefined}>
        <DialogTitle>{customer ? 'Sửa khách hàng' : 'Thêm khách'}</DialogTitle>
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
            <Actions guard={guard} label="Lưu" />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
