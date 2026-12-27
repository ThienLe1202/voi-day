import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ArrowsLeftRightIcon, CashRegisterIcon, UserSwitchIcon } from '@phosphor-icons/react'
import { Actions, MoneyField, Thumb } from './Products'
import { useChanged, useLeave } from './Leave'
import { depot, measure } from './channels'
import { Cell, Dash, ListGroup, useApp } from '@/components/mobile'
import { type Book, dayLabel, dong, millions, offsetOf, shortDate } from './data'
import { levels, sumLevels, toBring } from './shop'
import { STAFF, type Shift, openShift, shiftName, shiftStats } from './store'
import { PageHead, Row, Stats } from './views'

export type StoreTask =
  { kind: 'open' } | { kind: 'move'; product: string; /** phân loại được gợi ý mang ra */ variant?: string }
type Props = {
  book: Book
  openId: string | null
  onOpen: (id: string) => void
  onSell: () => void
  /** mở màn Ca của tôi của người đang đứng ca */ onStaff: () => void
  onTask: (t: StoreTask) => void
}

/** Ca không bán đơn nào và két không lệch thì không có gì để đối chiếu. */
const idle = (t: ReturnType<typeof shiftStats>, diff: number) => !t.count && !t.refund && !t.swap && !diff
const short = (n: number) => (n ? millions(n) : dong(0))

export function StoreView({ book, openId, onOpen, onSell, onStaff, onTask }: Props) {
  const app = useApp()
  const [shown, setShown] = useState(6)
  const [allStock, setAllStock] = useState(false)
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
  const head = (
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
    </>
  )
  const shiftSums = shift && stats && (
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
  )
  if (app)
    return (
      <Dash>
        {head}
        <section className="tile">
          <h2>{shift ? 'Ca đang mở' : 'Ca bán'}</h2>
          {shiftSums || <p>Ca trước để lại {dong(last?.kept ?? 0)} tiền lẻ trong két.</p>}
          {shift ? (
            <Button variant="secondary" size="lg" className="mt-4 h-12 w-full" onClick={onStaff}>
              <UserSwitchIcon size={18} />
              Sang màn nhân viên của {shift.staff}
            </Button>
          ) : (
            <Button size="lg" className="mt-4 h-12 w-full" onClick={() => onTask({ kind: 'open' })}>
              Mở ca
            </Button>
          )}
        </section>
        {gone.length > 0 && (
          <ListGroup id="can-mang-ra" card title="Cần mang ra cửa hàng">
            {gone.slice(0, 5).map(({ p, v, left }) => (
              <Cell
                key={v.id}
                media={<Thumb p={p} color={v.name} />}
                title={p.name}
                note={
                  <span>
                    {v.name}, kho còn {left}
                  </span>
                }
                action={{
                  label: 'Chuyển',
                  name: `Chuyển ${p.name}, ${v.name} ra cửa hàng`,
                  run: () => onTask({ kind: 'move', product: p.id, variant: v.id }),
                }}
                onPress={() => onOpen(p.id)}
              />
            ))}
          </ListGroup>
        )}
        <ListGroup card title="Doanh thu theo ca">
          {past.slice(0, shown).map((s) => {
            const t = shiftStats(book, s),
              diff = (s.counted ?? 0) - t.expected
            return (
              <Cell
                key={s.id}
                id={`ca-${s.id}`}
                title={s.name}
                value={dong(t.revenue)}
                note={
                  <span>
                    {dayLabel(s.date)}, {s.staff}
                  </span>
                }
                noteEnd={
                  idle(t, diff) ? (
                    <Badge>Không giao dịch</Badge>
                  ) : diff ? (
                    <Badge variant={diff < 0 ? 'danger' : 'warning'}>
                      {diff < 0 ? 'Thiếu' : 'Dư'} {dong(Math.abs(diff))}
                    </Badge>
                  ) : (
                    <Badge variant="success">Khớp két</Badge>
                  )
                }
                foot={(diff !== 0 || s.note) && <span>{s.note || 'Chưa ghi lý do'}</span>}
              />
            )
          })}
          {past.length > shown && (
            <li>
              <button type="button" className="m-more" onClick={() => setShown(shown + 14)}>
                Xem ca cũ hơn
              </button>
            </li>
          )}
        </ListGroup>
        <ListGroup card title="Tồn tại cửa hàng">
          {book.products.slice(0, allStock ? undefined : 6).map((p) => {
            const t = sumLevels(p, all)
            return (
              <Cell
                key={p.id}
                media={<Thumb p={p} />}
                title={p.name}
                note={
                  <span>
                    Trong kho {t.on - t.shop}
                    {t.held > 0 && `, giữ cho đơn ${t.held}`}
                  </span>
                }
                noteEnd={
                  <span className="m-stock">
                    <b>{t.shop}</b> tại quầy
                  </span>
                }
                onPress={() => onOpen(p.id)}
              />
            )
          })}
          {!allStock && book.products.length > 6 && (
            <li>
              <button type="button" className="m-more" onClick={() => setAllStock(true)}>
                Xem đủ {book.products.length} sản phẩm
              </button>
            </li>
          )}
        </ListGroup>
      </Dash>
    )
  return (
    <>
      {head}
      <div className="pair mb-10">
        <section>
          <h2 className="text-heading">{shift ? 'Ca đang mở' : 'Ca bán'}</h2>
          {shift && stats ? (
            shiftSums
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
              </>
            ) : (
              <Button size="lg" onClick={() => onTask({ kind: 'open' })}>
                Mở ca
              </Button>
            )}
          </div>
          {shift && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-4">
              <p className="min-w-0 flex-[1_1_220px] text-meta text-muted-foreground">
                {shift.staff} đếm tiền trong két rồi chốt ca ở màn nhân viên.
              </p>
              <Button variant="outline" onClick={onStaff}>
                <UserSwitchIcon size={16} />
                Sang màn nhân viên
              </Button>
            </div>
          )}
        </section>
        <section>
          <h2 id="can-mang-ra" className="scroll-mt-6 text-heading">
            Cần mang ra cửa hàng
          </h2>
          <p className="mt-1 text-meta text-muted-foreground">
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
      <h2 className="mb-3 text-heading">Doanh thu theo ca</h2>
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
                <TableCell className="wide money text-right">{short(t.cash)}</TableCell>
                <TableCell className="whitespace-normal">
                  <span>
                    {idle(t, diff) ? (
                      <Badge>Không giao dịch</Badge>
                    ) : diff ? (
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
                  <span className="money font-semibold">{short(t.revenue)}</span>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      {past.length > shown && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" size="lg" onClick={() => setShown(shown + 14)}>
            Xem ca cũ hơn
          </Button>
        </div>
      )}
      <h2 className="mt-10 mb-3 text-heading">Tồn tại cửa hàng</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Sản phẩm</TableHead>
            <TableHead className="text-right">Cửa hàng</TableHead>
            <TableHead className="wide text-right">Trong kho</TableHead>
            <TableHead className="wide text-right" title="Hàng đã có khách đặt, không bán cho người khác">
              Giữ cho đơn
            </TableHead>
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
                  <span className="text-muted-foreground">{t.held || '-'}</span>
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
  onClose,
  onStart,
}: {
  book: Book
  onClose: () => void
  onStart: (v: Pick<Shift, 'name' | 'staff' | 'float'>) => void
}) {
  const last = book.shifts.find((s) => s.to)
  const [staff, setStaff] = useState(STAFF[(STAFF.indexOf(last?.staff ?? '') + 1) % STAFF.length])
  const [money, setMoney] = useState(last?.kept ?? 1e6)
  const guard = useLeave(useChanged(money), onClose)
  return (
    <Dialog open onOpenChange={(o) => !o && guard.leave()}>
      <DialogContent className="sm:max-w-[440px]" aria-describedby={undefined}>
        <DialogTitle>Mở {shiftName().toLowerCase()}</DialogTitle>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            onStart({ name: shiftName(), staff, float: money })
          }}
        >
          <div className="flex flex-col gap-4">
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
            <Actions guard={guard} label="Mở ca" />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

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
  const app = useApp()
  /** Phân loại cửa hàng đã hết mà kho còn hàng chưa ai đặt, chỉ có nghĩa khi chuyển ra. */
  const empty = toShop ? p.variants.filter((v) => !all[v.id].shop && depot(all[v.id]) > all[v.id].held) : [],
    first = (variant && p.variants.some((v) => v.id === variant) ? variant : empty[0]?.id) ?? p.variants[0]?.id
  /** Các sản phẩm khác đã nhập số trong cùng lần chuyển này. */
  const others = book.products.filter((x) => x.id !== id && x.variants.some((v) => Number(qty[v.id]))),
    strayed = others.find((x) => x.variants.some((v) => Number(qty[v.id]) > room(v.id)))
  const [filled, setFilled] = useState(false)
  const fill = () => {
    setQty({ ...qty, ...Object.fromEntries(empty.map((v) => [v.id, String(toBring(book, all[v.id], v.id))])) })
    setFilled(true)
  }
  const guard = useLeave(useChanged(list), onClose)
  return (
    <Dialog open onOpenChange={(o) => !o && guard.leave()}>
      <DialogContent className="sm:max-w-[480px]" aria-describedby={undefined}>
        <DialogTitle>Chuyển hàng</DialogTitle>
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
              <Select value={id} onValueChange={setId}>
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
            {empty.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-meta text-muted-foreground">{empty.length} phân loại cửa hàng đã hết</span>
                <Button variant="soft" size="sm" type="button" onClick={fill}>
                  Điền nhanh size hết
                </Button>
              </div>
            )}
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
                        autoFocus={!app && v.id === first}
                        className="qty ml-auto h-8 w-16 px-1 text-center"
                        inputMode="numeric"
                        placeholder="0"
                        disabled={room(v.id) <= 0}
                        aria-invalid={Number(qty[v.id]) > room(v.id)}
                        aria-label={`Chuyển ${v.name}`}
                        value={qty[v.id] ?? ''}
                        onChange={(e) => {
                          setQty({ ...qty, [v.id]: e.target.value.replace(/\D/g, '').slice(0, 4) })
                          setFilled(false)
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {others.length > 0 && (
              <p className="text-meta">
                Cùng chuyến:{' '}
                {others
                  .map((x) => `${x.name} ${x.variants.reduce((s, v) => s + (Number(qty[v.id]) || 0), 0)} món`)
                  .join(', ')}
              </p>
            )}
            <span className={cn('text-meta', over || (tried && !count) ? 'text-danger' : 'text-muted-foreground')}>
              {over
                ? `Có phân loại${strayed ? ` của ${strayed.name}` : ''} chuyển nhiều hơn số đang có ${toShop ? 'trong kho' : 'ở cửa hàng'}.`
                : tried && !count
                  ? 'Nhập số lượng cho ít nhất một phân loại'
                  : filled || (variant && qty[variant] === hinted[variant])
                    ? 'Điền sẵn theo số bán tại quầy 7 ngày qua, ít nhất 1 món. Bạn sửa được.'
                    : 'Tổng tồn không đổi, chỉ đổi chỗ để hàng.'}
            </span>
            <Actions guard={guard} label={count ? `Chuyển ${count} món` : 'Chuyển'} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
