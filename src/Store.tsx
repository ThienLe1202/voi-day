import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ArrowsLeftRightIcon, CashRegisterIcon, LockKeyIcon } from '@phosphor-icons/react'
import { Actions, MoneyField, Thumb } from './Products'
import { depot, measure } from './channels'
import { type Book, dayLabel, dong, millions, offsetOf, shortDate } from './data'
import { levels, sumLevels, toBring } from './shop'
import { STAFF, type Shift, openShift, shiftName, shiftStats } from './store'
import { PageHead, Row, Stats } from './views'

export type StoreTask =
  | { kind: 'open' }
  | { kind: 'close' }
  | { kind: 'move'; product: string; /** phân loại được gợi ý mang ra */ variant?: string }
type Props = {
  book: Book
  openId: string | null
  onOpen: (id: string) => void
  onSell: () => void
  onTask: (t: StoreTask) => void
}

export function StoreView({ book, openId, onOpen, onSell, onTask }: Props) {
  const [shown, setShown] = useState(6)
  const all = levels(book),
    shift = openShift(book),
    stats = shift && shiftStats(book, shift),
    last = book.shifts.find((s) => s.to)
  const today = measure(
    book,
    book.orders.filter((o) => o.channel === 'Cửa hàng' && !offsetOf(o.date)),
  )
  const gone = book.products.flatMap((p) =>
    p.variants
      .filter((v) => !all[v.id].shop && depot(all[v.id]) > all[v.id].held)
      .map((v) => ({ p, v, left: depot(all[v.id]) })),
  )
  const sold = new Map<string, number>()
  for (const o of book.orders)
    if (o.channel === 'Cửa hàng' && o.status === 'done' && -offsetOf(o.date) < 14)
      for (const l of o.lines) sold.set(l.variant, (sold.get(l.variant) ?? 0) + l.qty)
  const past = book.shifts.filter((s) => s.to)
  return (
    <>
      <PageHead
        title={
          shift
            ? [
                [3, shift.name],
                [2, 'đang mở,'],
                [4, 'két phải có'],
                [1, dong(stats!.expected)],
              ]
            : 'Chưa mở ca'
        }
        note={
          shift
            ? `${shift.staff} đứng ca${offsetOf(shift.date) ? ` ngày ${shortDate(shift.date)}` : ''}, từ ${shift.from}.`
            : 'Mở ca để bắt đầu bán tại quầy.'
        }
      />
      <Stats
        items={[
          ['Doanh thu hôm nay', millions(today.revenue)],
          ['Đơn hôm nay', String(today.count)],
          ['Tiền mặt trong két', dong(stats?.expected ?? last?.kept ?? 0)],
          ['Hàng tại cửa hàng', `${Object.values(all).reduce((s, l) => s + l.shop, 0)} món`],
        ]}
      />
      <div className="pair mb-10">
        <section>
          <h2 className="text-heading">{shift ? 'Ca đang mở' : 'Ca bán'}</h2>
          {shift && stats ? (
            <dl className="result">
              <dt>Tiền lẻ đầu ca</dt>
              <dd className="money">{dong(shift.float)}</dd>
              <dt>
                Khách trả tiền mặt<small>{stats.cashCount} đơn</small>
              </dt>
              <dd className="money">+{dong(stats.cash)}</dd>
              {!!stats.stay && (
                <>
                  <dt>
                    Tiền mặt của đơn đã hoàn<small>Hoàn cho khách bằng chuyển khoản</small>
                  </dt>
                  <dd className="money">+{dong(stats.stay)}</dd>
                </>
              )}
              {!!stats.swap && (
                <>
                  <dt>
                    Phần chênh khi đổi hàng<small>Tính vào tiền mặt</small>
                  </dt>
                  <dd className="money">
                    {stats.swap > 0 ? '+' : '−'}
                    {dong(Math.abs(stats.swap))}
                  </dd>
                </>
              )}
              {stats.refund > 0 && (
                <>
                  <dt>Trả lại khách hoàn hàng</dt>
                  <dd className="money">−{dong(stats.refund)}</dd>
                </>
              )}
              <dt className="total">Két phải có</dt>
              <dd className="total money">{dong(stats.expected)}</dd>
              <dt>
                Khách chuyển khoản<small>Vào thẳng tài khoản, không qua két</small>
              </dt>
              <dd className="money">{dong(stats.bank)}</dd>
              {!!stats.swap && (
                <>
                  <dt>
                    Phần chênh khi đổi hàng<small>Tính vào chuyển khoản</small>
                  </dt>
                  <dd className="money">
                    {stats.swap < 0 ? '+' : '−'}
                    {dong(Math.abs(stats.swap))}
                  </dd>
                </>
              )}
            </dl>
          ) : (
            <p className="mt-3 text-meta text-muted-foreground">
              Ca trước để lại {dong(last?.kept ?? 0)} tiền lẻ trong két.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {shift ? (
              <>
                <Button size="lg" onClick={onSell}>
                  <CashRegisterIcon size={16} />
                  Bán tại quầy
                </Button>
                <Button variant="secondary" size="lg" onClick={() => onTask({ kind: 'close' })}>
                  <LockKeyIcon size={16} />
                  Chốt ca
                </Button>
              </>
            ) : (
              <Button size="lg" onClick={() => onTask({ kind: 'open' })}>
                Mở ca
              </Button>
            )}
          </div>
        </section>
        <section>
          <h2 className="text-heading">Cần mang ra cửa hàng</h2>
          <p className="mt-0.5 text-meta text-muted-foreground">
            {gone.length
              ? 'Cửa hàng đã hết nhưng trong kho vẫn còn.'
              : 'Phân loại nào còn trong kho cũng đang có ở cửa hàng.'}
          </p>
          <ul className="lines mt-2">
            {gone.slice(0, 5).map(({ p, v, left }) => (
              <li key={v.id}>
                <Thumb p={p} color={v.name} />
                <span>
                  {p.name}
                  <small>
                    {v.name}, kho còn {left}
                  </small>
                </span>
                <Button
                  variant="soft"
                  size="sm"
                  aria-label={`Chuyển ${p.name}, ${v.name} ra cửa hàng`}
                  onClick={() => onTask({ kind: 'move', product: p.id, variant: v.id })}
                >
                  Chuyển
                </Button>
              </li>
            ))}
          </ul>
          {gone.length > 5 && (
            <p className="mt-2 text-meta text-muted-foreground">và {gone.length - 5} phân loại khác</p>
          )}
        </section>
      </div>
      <h2 className="mb-2 text-heading">Doanh thu theo ca</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ca</TableHead>
            <TableHead className="wide">Người đứng ca</TableHead>
            <TableHead className="wide text-right">Đơn</TableHead>
            <TableHead className="wide text-right">Tiền mặt</TableHead>
            <TableHead>Kiểm két</TableHead>
            <TableHead className="text-right">Doanh thu</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {past.slice(0, shown).map((s) => {
            const t = shiftStats(book, s),
              diff = (s.counted ?? 0) - t.expected
            return (
              <TableRow key={s.id} id={`ca-${s.id}`} tabIndex={-1} className="outline-none focus-visible:bg-muted">
                <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                  {s.name}
                  <div className="text-meta text-muted-foreground">{dayLabel(s.date)}</div>
                </TableHead>
                <TableCell className="wide">
                  <span className="text-muted-foreground">{s.staff}</span>
                </TableCell>
                <TableCell className="wide num text-right">{t.count}</TableCell>
                <TableCell className="wide money text-right">{millions(t.cash)}</TableCell>
                <TableCell className="whitespace-normal">
                  <span>
                    {diff ? (
                      <Badge variant={diff < 0 ? 'danger' : 'warning'}>
                        {diff < 0 ? 'Thiếu' : 'Dư'} {dong(Math.abs(diff))}
                      </Badge>
                    ) : (
                      <Badge variant="success">Khớp</Badge>
                    )}
                  </span>
                  {(diff !== 0 || s.note) && (
                    <div className="mt-1 text-meta text-muted-foreground">
                      {s.staff}: {s.note || 'chưa ghi lý do'}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <span className="money font-semibold">{millions(t.revenue)}</span>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      {past.length > shown && (
        <Button variant="link" size="sm" className="mt-2 px-0" onClick={() => setShown(shown + 14)}>
          Xem ca cũ hơn
        </Button>
      )}
      <h2 className="mt-10 mb-2 text-heading">Tồn tại cửa hàng</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Sản phẩm</TableHead>
            <TableHead className="text-right">Cửa hàng</TableHead>
            <TableHead className="wide text-right">Trong kho</TableHead>
            <TableHead className="wide text-right">Bán tại quầy 14 ngày</TableHead>
            <TableHead>
              <span className="sr-only">Chuyển hàng</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {book.products.map((p) => {
            const t = sumLevels(p, all)
            return (
              <Row key={p.id} t={p} openId={openId} onOpen={onOpen}>
                <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                  <span className="withthumb">
                    <Thumb p={p} />
                    <span>
                      <Button variant="inline" size="inline" className="rowbtn">
                        {p.name}
                      </Button>
                      <span className="block text-meta text-muted-foreground">{p.brand}</span>
                    </span>
                  </span>
                </TableHead>
                <TableCell className="num text-right font-semibold">{t.shop}</TableCell>
                <TableCell className="wide num text-right">
                  <span className="text-muted-foreground">{t.on - t.shop}</span>
                </TableCell>
                <TableCell className="wide num text-right">
                  <span className="text-muted-foreground">
                    {p.variants.reduce((s, v) => s + (sold.get(v.id) ?? 0), 0)}
                  </span>
                </TableCell>
                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Chuyển hàng ${p.name}`}
                    onClick={() => onTask({ kind: 'move', product: p.id })}
                  >
                    <ArrowsLeftRightIcon size={14} />
                    <span className="max-[560px]:hidden">Chuyển</span>
                  </Button>
                </TableCell>
              </Row>
            )
          })}
        </TableBody>
      </Table>
    </>
  )
}

export function ShiftDialog({
  book,
  closing,
  onClose,
  onStart,
  onFinish,
}: {
  book: Book
  closing?: Shift
  onClose: () => void
  onStart: (v: Pick<Shift, 'name' | 'staff' | 'float'>) => void
  onFinish: (v: { counted: number; kept: number; note: string }) => void
}) {
  const last = book.shifts.find((s) => s.to),
    right = closing ? shiftStats(book, closing).expected : 0
  const [staff, setStaff] = useState(STAFF[(STAFF.indexOf(last?.staff ?? '') + 1) % STAFF.length])
  const [money, setMoney] = useState(closing ? 0 : (last?.kept ?? 1e6))
  const [kept, setKept] = useState(Math.min(1e6, right))
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const diff = money - right,
    tooMuch = kept > money
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[440px]" aria-describedby={undefined}>
        <DialogTitle className="text-heading">
          {closing ? `Chốt ${closing.name.toLowerCase()}` : `Mở ${shiftName().toLowerCase()}`}
        </DialogTitle>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (!closing) onStart({ name: shiftName(), staff, float: money })
            else if (money && !tooMuch) onFinish({ counted: money, kept, note: note.trim() })
          }}
        >
          <div className="flex flex-col gap-4">
            {closing ? (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="text-meta text-muted-foreground">Két phải có</span>
                  <span className="money text-figure">{dong(right)}</span>
                </div>
                <MoneyField
                  id="q-count"
                  label="Tiền đếm được trong két"
                  value={money}
                  onChange={setMoney}
                  error={tried && !money && 'Đếm tiền trong két rồi nhập vào đây'}
                />
                {money > 0 && (
                  <span className={cn('text-meta', diff ? 'text-danger' : 'text-muted-foreground')}>
                    {diff
                      ? `${diff < 0 ? 'Thiếu' : 'Dư'} ${dong(Math.abs(diff))} so với sổ. Khoản lệch được ghi vào Giao dịch.`
                      : 'Khớp với sổ.'}
                  </span>
                )}
                <MoneyField
                  id="q-keep"
                  label="Để lại cho ca sau"
                  value={kept}
                  onChange={setKept}
                  error={tried && tooMuch && 'Nhiều hơn số tiền đếm được'}
                />
                <div className="field">
                  <label className="text-sm font-medium" htmlFor="q-note">
                    Ghi chú
                  </label>
                  <Textarea
                    id="q-note"
                    rows={2}
                    maxLength={200}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
                {money > 0 && !tooMuch && (
                  <span className="text-meta text-muted-foreground">Mang nộp {dong(money - kept)}.</span>
                )}
              </>
            ) : (
              <>
                <div className="field">
                  <label className="text-sm font-medium" htmlFor="q-staff">
                    Người đứng ca
                  </label>
                  <Select value={staff} onValueChange={setStaff}>
                    <SelectTrigger className="w-full" id="q-staff">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STAFF.map((x) => (
                        <SelectItem key={x} value={x}>
                          {x}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <MoneyField id="q-float" label="Tiền lẻ đầu ca" value={money} onChange={setMoney} />
              </>
            )}
            <Actions onClose={onClose} label={closing ? 'Chốt ca' : 'Mở ca'} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Chuyển hàng giữa kho và cửa hàng. Tổng tồn không đổi. */
export function TransferDialog({
  book,
  product,
  variant,
  onClose,
  onSave,
}: {
  book: Book
  product: string
  variant?: string
  onClose: () => void
  onSave: (qty: Record<string, number>, toShop: boolean) => void
}) {
  const all = levels(book)
  const [id, setId] = useState(product)
  const [way, setWay] = useState('shop')
  const [hinted] = useState<Record<string, string>>(() =>
    variant ? { [variant]: String(toBring(book, all[variant], variant)) } : {},
  )
  const [qty, setQty] = useState(hinted)
  const [tried, setTried] = useState(false)
  const p = book.products.find((x) => x.id === id)!,
    toShop = way === 'shop',
    room = (v: string) => (toShop ? depot(all[v]) : all[v].shop)
  const list = Object.entries(qty)
      .map(([v, n]) => [v, Number(n)] as const)
      .filter(([, n]) => n),
    over = list.some(([v, n]) => n > room(v)),
    count = list.reduce((s, [, n]) => s + n, 0)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px]" aria-describedby={undefined}>
        <DialogTitle className="text-heading">Chuyển hàng</DialogTitle>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (count && !over) onSave(Object.fromEntries(list.map(([v, n]) => [v, toShop ? n : -n])), toShop)
          }}
        >
          <div className="flex flex-col gap-4">
            <Segmented
              value={way}
              onValueChange={(v) => {
                setWay(v)
                setQty({})
              }}
            >
              <SegmentedItem value="shop">Ra cửa hàng</SegmentedItem>
              <SegmentedItem value="depot">Về kho</SegmentedItem>
            </Segmented>
            <div className="field">
              <label className="text-sm font-medium" htmlFor="v-product">
                Sản phẩm
              </label>
              <Select
                value={id}
                onValueChange={(v) => {
                  setId(v)
                  setQty({})
                }}
              >
                <SelectTrigger className="w-full" id="v-product">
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
            </div>
            <table className="mini">
              <thead>
                <tr>
                  <th>Phân loại</th>
                  <th>Kho</th>
                  <th>Cửa hàng</th>
                  <th>Chuyển</th>
                </tr>
              </thead>
              <tbody>
                {p.variants.map((v) => (
                  <tr key={v.id}>
                    <th scope="row">{v.name}</th>
                    <td>{depot(all[v.id])}</td>
                    <td data-state={all[v.id].shop ? undefined : 'out'}>{all[v.id].shop}</td>
                    <td>
                      <Input
                        className="qty ml-auto h-8 w-16 px-1 text-center"
                        inputMode="numeric"
                        placeholder="0"
                        disabled={room(v.id) <= 0}
                        aria-invalid={Number(qty[v.id]) > room(v.id)}
                        aria-label={`Chuyển ${v.name}`}
                        value={qty[v.id] ?? ''}
                        onChange={(e) => setQty({ ...qty, [v.id]: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <span className={cn('text-meta', over || (tried && !count) ? 'text-danger' : 'text-muted-foreground')}>
              {over
                ? `Có phân loại chuyển nhiều hơn số đang có ${toShop ? 'trong kho' : 'ở cửa hàng'}.`
                : tried && !count
                  ? 'Nhập số lượng cho ít nhất một phân loại'
                  : variant && qty[variant] === hinted[variant]
                    ? 'Điền sẵn theo số bán tại quầy 7 ngày qua, ít nhất 1 món. Bạn sửa được.'
                    : 'Tổng tồn không đổi, chỉ đổi chỗ để hàng.'}
            </span>
            <Actions onClose={onClose} label={count ? `Chuyển ${count} món` : 'Chuyển'} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
