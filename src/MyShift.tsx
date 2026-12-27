import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { LockKeyIcon, PackageIcon, SneakerIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { LeaveBar, useLeave } from './Leave'
import { summary } from './Orders'
import { MoneyField } from './Products'
import { type Book, dayLabel, dong, offsetOf, shortDate } from './data'
import { type Order, cashIn, countOf, isSale, payName, totalOf } from './shop'
import { type Shift, gapOf, shiftName, shiftStats } from './store'
import { PageHead, Stats } from './views'
import { Cell, ListGroup, useApp } from '@/components/mobile'

const GapBadge = ({ gap, idle }: { gap: number; /** ca không bán đơn nào */ idle?: boolean }) =>
  idle && !gap ? (
    <Badge>Không giao dịch</Badge>
  ) : gap ? (
    <Badge variant={gap < 0 ? 'danger' : 'warning'}>
      {gap < 0 ? 'Thiếu' : 'Dư'} {dong(Math.abs(gap))}
    </Badge>
  ) : (
    <Badge variant="success">Khớp</Badge>
  )

/** Mở ca: nhập tiền lẻ đang có trong két. */
export function OpenShift({
  me,
  book,
  onStart,
}: {
  me: string
  book: Book
  onStart: (v: Pick<Shift, 'name' | 'staff' | 'float'>) => void
}) {
  const kept = book.shifts.find((s) => s.to)?.kept ?? 0
  const [money, setMoney] = useState(kept)
  const gap = money - kept
  return (
    <div className="opening">
      <PageHead title={`Chào ${me},\nMở ca để bắt đầu bán`} note="Đếm tiền lẻ có sẵn trong két rồi nhập vào đây." />
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          onStart({ name: shiftName(), staff: me, float: money })
        }}
      >
        <MoneyField id="c-float" label="Tiền lẻ đầu ca" value={money} onChange={setMoney} />
        <p className={gap ? 'text-meta text-danger' : 'text-meta text-muted-foreground'}>
          Ca trước để lại {dong(kept)},{' '}
          {gap
            ? `${gap < 0 ? 'thiếu' : 'dư'} ${dong(Math.abs(gap))}. Đếm lại trước khi mở ca.`
            : 'khớp với số bạn nhập.'}
        </p>
        <Button size="lg" type="submit">
          Mở {shiftName().toLowerCase()}
        </Button>
      </form>
    </div>
  )
}

/** Mỗi lúc chỉ có một ca mở, nên người khác phải chờ chốt ca. */
export const OthersShift = ({ shift, packing, onSwitch }: { shift: Shift; packing: number; onSwitch: () => void }) => (
  <>
    <PageHead
      title={[
        [1, shift.staff],
        [2, 'đang đứng ca'],
        [4, 'từ'],
        [3, shift.from],
      ]}
      note={`Khi ${shift.staff} chốt ca, bạn mở ca của mình rồi bán tại quầy. Trong lúc chờ, bạn vẫn đóng gói và tra tồn kho được.`}
    />
    <div className="m-stack flex flex-wrap gap-2">
      <Button size="lg" asChild>
        <a href="#dong-goi">
          <PackageIcon size={16} />
          {packing ? `Đóng gói ${packing} đơn đủ hàng` : 'Mở Đóng gói'}
        </a>
      </Button>
      <Button variant="secondary" size="lg" asChild>
        <a href="#ton-kho">
          <SneakerIcon size={16} />
          Tra tồn kho
        </a>
      </Button>
      <Button variant="ghost" size="lg" onClick={onSwitch}>
        Xem với vai trò {shift.staff}
      </Button>
    </div>
  </>
)

/** Tiền đã trả lại khách: đơn đội nhóm chỉ tính phần cọc. */
const paidOf = (o: Order) => o.deposit?.amount ?? totalOf(o.lines)

export function MyShift({ shift, book, onClose }: { shift: Shift; book: Book; onClose: () => void }) {
  const app = useApp()
  const orders = book.orders.filter((o) => o.shiftId === shift.id && isSale(o))
  /** Đơn khách trả lại: đơn của ca trước lấy tiền từ két ca này, đơn của chính ca này thì không còn tính là đã bán. */
  const returns = book.orders.filter(
    (o) => o.status === 'return' && (o.refundShift === shift.id || o.shiftId === shift.id),
  )
  const tillNote = (o: Order) =>
    o.refundShift === shift.id
      ? `Bớt ${dong(cashIn(o))}, đơn bán ở ca trước`
      : !cashIn(o)
        ? 'Không đổi, hoàn bằng chuyển khoản'
        : o.refundBy === 'bank'
          ? `Vẫn giữ ${dong(cashIn(o))}, hoàn bằng chuyển khoản`
          : 'Không tính nữa, đơn bán trong ca này'
  const head = (
    <PageHead
      title={[
        [3, shift.name],
        [2, 'đang mở'],
        [4, 'từ'],
        [1, shift.from],
      ]}
      note={`${shift.staff} đứng ca, ${offsetOf(shift.date) ? `ngày ${shortDate(shift.date)}` : `hôm nay, ${shortDate(shift.date)}`}.`}
    />
  )
  const stats = (
    <Stats
      items={[
        ['Đơn đã bán', String(orders.length)],
        ['Món đã bán', String(orders.reduce((n, o) => n + countOf(o.lines), 0))],
        ['Tiền lẻ đầu ca', dong(shift.float)],
      ]}
    />
  )
  if (app)
    return (
      <>
        {head}
        {stats}
        <ListGroup card title="Đơn trong ca này">
          {orders.map((o) => {
            const s = summary(book, o)
            return (
              <Cell
                key={o.id}
                title={o.customer}
                value={dong(totalOf(o.lines))}
                note={
                  <span>
                    {s.text}
                    {o.lines.length > 1 && ` ${s.more}`}
                  </span>
                }
                foot={`${o.code}, ${(payName(o) ?? '').toLowerCase()}${o.swapFor ? `, đổi từ ${o.swapFor}` : ''}`}
                badges={o.byOwner && <Badge>Chủ shop bán</Badge>}
              />
            )
          })}
          {!orders.length && <Cell title="Chưa bán đơn nào" note="Đơn bán tại quầy sẽ hiện ở đây." />}
        </ListGroup>
        {returns.length > 0 && (
          <ListGroup card title="Khách trả hàng">
            {returns.map((o) => (
              <Cell
                key={o.id}
                title={o.customer}
                value={dong(paidOf(o))}
                note={<span>{o.partOf ? `${o.code}, một phần đơn ${o.partOf}` : o.code}</span>}
                foot={<span>Két: {tillNote(o)}</span>}
              />
            ))}
          </ListGroup>
        )}
      </>
    )
  return (
    <>
      <div className="reporthead">
        {head}
        <Button size="lg" className="mb-6 max-[560px]:w-full" onClick={onClose}>
          <LockKeyIcon size={16} />
          Bắt đầu chốt ca
        </Button>
      </div>
      {stats}
      <h2 className="mb-3 text-heading">Đơn trong ca này</h2>
      {orders.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Đơn</TableHead>
              <TableHead className="wide">Sản phẩm</TableHead>
              <TableHead>Khách trả bằng</TableHead>
              <TableHead className="text-right">Tổng tiền</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((o) => {
              const s = summary(book, o)
              return (
                <TableRow key={o.id}>
                  <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                    {o.code}
                    <div className="text-meta text-muted-foreground">
                      {o.customer}
                      {o.swapFor && `, đổi từ ${o.swapFor}`}
                    </div>
                    {o.byOwner && <Badge className="mt-1">Chủ shop bán</Badge>}
                  </TableHead>
                  <TableCell className="wide">
                    {s.text}
                    {s.more && <div className="text-meta text-muted-foreground">{s.more}</div>}
                  </TableCell>
                  <TableCell>
                    <span className="text-muted-foreground">{payName(o)}</span>
                  </TableCell>
                  <TableCell className="money text-right font-semibold">{dong(totalOf(o.lines))}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      ) : (
        <p className="text-muted-foreground">Chưa bán đơn nào trong ca này.</p>
      )}
      {returns.length > 0 && (
        <>
          <h2 className="mt-10 mb-3 text-heading">Khách trả hàng</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Đơn</TableHead>
                <TableHead>Tiền trong két</TableHead>
                <TableHead className="text-right">Đã trả khách</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {returns.map((o) => (
                <TableRow key={o.id}>
                  <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                    {o.code}
                    <div className="text-meta text-muted-foreground">
                      {o.customer}
                      {o.partOf && `, một phần đơn ${o.partOf}`}
                    </div>
                  </TableHead>
                  <TableCell className="whitespace-normal">
                    <span className="text-muted-foreground">{tillNote(o)}</span>
                  </TableCell>
                  <TableCell className="money text-right font-semibold">{dong(paidOf(o))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </>
  )
}

/** Ca không bán, không hoàn đơn nào thì két khớp cũng chẳng nói lên điều gì. */
const isIdle = (b: Book, s: Shift) => {
  const t = shiftStats(b, s)
  return !t.count && !t.refund && !t.swap
}
/** Tiền mặt nộp lại cho chủ shop sau khi để tiền lẻ cho ca sau. */
const handedIn = (s: Shift) => (s.counted ?? 0) - (s.kept ?? 0)

export function PastShifts({ me, book }: { me: string; book: Book }) {
  const [shown, setShown] = useState(5)
  const app = useApp()
  const mine = book.shifts.filter((s) => s.to && s.staff === me)
  if (app)
    return (
      <ListGroup card title="Ca trước của tôi">
        {mine.slice(0, shown).map((s) => (
          <Cell
            key={s.id}
            title={s.name}
            value={`${shiftStats(book, s).count} đơn`}
            note={
              <span>
                {dayLabel(s.date)}, {s.from} đến {s.to}
              </span>
            }
            noteEnd={<GapBadge gap={gapOf(book, s)} idle={isIdle(book, s)} />}
            foot={
              <span>
                Tiền mặt bán ra {dong(shiftStats(book, s).cash)}, nộp {dong(handedIn(s))}
                {s.note && <span className="block">{s.note}</span>}
              </span>
            }
          />
        ))}
        {!mine.length && <Cell title="Chưa có ca nào đã chốt" />}
        {mine.length > shown && (
          <li>
            <button type="button" className="m-more" onClick={() => setShown(shown + 10)}>
              Xem ca cũ hơn
            </button>
          </li>
        )}
      </ListGroup>
    )
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-heading">Ca trước của tôi</h2>
      {mine.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ca</TableHead>
              <TableHead className="text-right">Đơn</TableHead>
              <TableHead className="wide text-right">Tiền lẻ đầu ca</TableHead>
              <TableHead className="wide text-right">Tiền mặt bán ra</TableHead>
              <TableHead className="wide text-right">Đếm được cuối ca</TableHead>
              <TableHead className="wide text-right">Tiền nộp</TableHead>
              <TableHead className="text-right">Kiểm két</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mine.slice(0, shown).map((s) => (
              <TableRow key={s.id}>
                <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                  {s.name}
                  <div className="text-meta text-muted-foreground">
                    {dayLabel(s.date)}, {s.from} đến {s.to}
                  </div>
                  {s.note && <div className="text-meta text-muted-foreground">{s.note}</div>}
                </TableHead>
                <TableCell className="num text-right">{shiftStats(book, s).count}</TableCell>
                <TableCell className="wide money text-right">
                  <span className="text-muted-foreground">{dong(s.float)}</span>
                </TableCell>
                <TableCell className="wide money text-right">{dong(shiftStats(book, s).cash)}</TableCell>
                <TableCell className="wide money text-right">{dong(s.counted ?? 0)}</TableCell>
                <TableCell className="wide money text-right">{dong(handedIn(s))}</TableCell>
                <TableCell className="text-right">
                  <GapBadge gap={gapOf(book, s)} idle={isIdle(book, s)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-muted-foreground">Bạn chưa có ca nào đã chốt.</p>
      )}
      {mine.length > shown && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" size="lg" onClick={() => setShown(shown + 10)}>
            Xem ca cũ hơn
          </Button>
        </div>
      )}
    </section>
  )
}

const NOTES = [5e5, 2e5, 1e5, 5e4, 2e4, 1e4]
/** Chốt ca hai bước: đếm tiền trước, đếm xong mới thấy số trên sổ, để người đếm không bị số trên sổ dẫn. */
export function CloseShift({
  shift,
  book,
  onClose,
  onFinish,
}: {
  shift: Shift
  book: Book
  onClose: () => void
  onFinish: (v: { counted: number; kept: number; note: string }) => void
}) {
  const [count, setCount] = useState<Record<number, string>>({})
  const [small, setSmall] = useState(0)
  const [done, setDone] = useState(false)
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const counted = NOTES.reduce((s, n) => s + n * Number(count[n] ?? 0), small),
    { expected: right, refund } = shiftStats(book, shift),
    gap = counted - right
  const [kept, setKept] = useState(1e6)
  const guard = useLeave(counted > 0 || !!note, onClose),
    leaving = <LeaveBar guard={guard} ask="Bỏ số tiền đang đếm?" stay="Đếm tiếp" />
  const tooMuch = kept > counted,
    noReason = !!gap && !note.trim()
  return (
    <Dialog open onOpenChange={(o) => !o && guard.leave()}>
      <DialogContent
        className="max-h-[calc(100dvh-24px)] overflow-y-auto sm:max-w-[480px]"
        aria-describedby={undefined}
      >
        <DialogTitle>{done ? 'Chốt ca, so với sổ' : 'Chốt ca, đếm tiền trong két'}</DialogTitle>
        {done ? (
          <form
            key="book"
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              setTried(true)
              if (!tooMuch && !noReason) onFinish({ counted, kept, note: note.trim() })
            }}
          >
            <dl className="result mt-0">
              <dt>Bạn đếm được</dt>
              <dd className="money">{dong(counted)}</dd>
              <dt>
                Trên sổ
                {refund > 0 && <small>Đã trừ {dong(refund)} trả lại khách</small>}
              </dt>
              <dd className="money">{dong(right)}</dd>
              <dt className="total">Chênh lệch</dt>
              <dd>
                <GapBadge gap={gap} />
              </dd>
            </dl>
            {gap !== 0 && (
              <div className="gapwarn" role="alert">
                <WarningCircleIcon size={20} weight="fill" aria-hidden="true" />
                <div>
                  <b>
                    Két {gap < 0 ? 'thiếu' : 'dư'} {dong(Math.abs(gap))}
                  </b>
                  <p>Đếm lại một lần nữa. Vẫn lệch thì ghi lý do, chủ shop sẽ thấy cả hai.</p>
                </div>
              </div>
            )}
            {gap !== 0 && (
              <div className="field">
                <label className="text-sm font-medium" htmlFor="c-note">
                  Lý do {gap < 0 ? 'thiếu' : 'dư'}
                </label>
                <Textarea
                  id="c-note"
                  rows={2}
                  maxLength={200}
                  aria-invalid={tried && noReason}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                {tried && noReason && <span className="text-meta text-danger">Ghi lý do để chủ shop biết</span>}
              </div>
            )}
            <MoneyField
              id="c-kept"
              label="Để lại cho ca sau"
              value={kept}
              onChange={setKept}
              error={tried && tooMuch && 'Nhiều hơn số tiền đếm được'}
            />
            <p className="text-meta text-muted-foreground">
              {tooMuch
                ? `Két chỉ có ${dong(counted)}, để lại tối đa chừng đó.`
                : `Sửa được nếu ca sau cần nhiều hay ít tiền lẻ hơn. Mang nộp ${dong(counted - kept)}.`}
            </p>
            {guard.asking ? (
              leaving
            ) : (
              <div data-actions="" className="flex justify-end gap-3">
                <Button variant="secondary" size="lg" type="button" onClick={() => setDone(false)}>
                  Đếm lại
                </Button>
                <Button size="lg" type="submit">
                  Xác nhận chốt ca
                </Button>
              </div>
            )}
          </form>
        ) : (
          <form
            key="count"
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (!counted) return setTried(true)
              setKept(Math.min(1e6, counted))
              setTried(false)
              setDone(true)
            }}
          >
            <table className="mini counting">
              <thead>
                <tr>
                  <th>Mệnh giá</th>
                  <th>Số tờ</th>
                  <th>Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {NOTES.map((n) => (
                  <tr key={n}>
                    <th scope="row" className="money">
                      {dong(n)}
                    </th>
                    <td>
                      <Input
                        className="qty mx-auto h-8 w-14 px-1 text-center"
                        inputMode="numeric"
                        placeholder="0"
                        aria-label={`Số tờ ${dong(n)}`}
                        value={count[n] ?? ''}
                        onChange={(e) => setCount({ ...count, [n]: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                      />
                    </td>
                    <td className="money">{dong(n * Number(count[n] ?? 0))}</td>
                  </tr>
                ))}
                <tr>
                  <th scope="row">
                    <label htmlFor="c-small">Tiền lẻ khác (₫)</label>
                    <small>Tổng các tờ dưới 10.000 ₫</small>
                  </th>
                  <td colSpan={2}>
                    <Input
                      className="qty ml-auto h-8 w-28 px-2 text-right"
                      inputMode="numeric"
                      placeholder="0 ₫"
                      id="c-small"
                      value={small ? small.toLocaleString('vi-VN') : ''}
                      onChange={(e) => setSmall(Number(e.target.value.replace(/\D/g, '').slice(0, 7)))}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="flex items-baseline justify-between">
              <span className="text-meta text-muted-foreground">Bạn đếm được</span>
              <span className="money text-figure" aria-live="polite">
                {dong(counted)}
              </span>
            </div>
            <p className={tried ? 'text-meta text-danger' : 'text-meta text-muted-foreground'}>
              {tried ? 'Nhập số tờ đếm được trong két.' : 'Số tiền trên sổ hiện ra sau khi bạn đếm xong.'}
            </p>
            {guard.asking ? (
              leaving
            ) : (
              <div data-actions="" className="flex justify-end gap-3">
                <Button variant="secondary" size="lg" type="button" onClick={guard.leave}>
                  Huỷ
                </Button>
                <Button size="lg" type="submit">
                  Đếm xong
                </Button>
              </div>
            )}
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
