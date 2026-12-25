import { type RefObject, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { BookmarkSimpleIcon, CopyIcon } from '@phosphor-icons/react'
import { DatePicker } from './DatePicker'
import { LeaveBar, useChanged, useLeave } from './Leave'
import { Panel } from './Panel'
import { useApp } from '@/components/mobile'
import { type Order, type Purchase, TEAM, countOf, totalOf } from './shop'
import { SOURCE } from './source'
import { type Item, type Kind, type Source, CATEGORIES, SALES, dayAt, dong, offsetOf, shortDate } from './data'

type Save = (v: Omit<Item, 'id'>, plan?: boolean) => void
type FormProps = {
  item: Item | null
  initialKind?: Kind
  /** thêm từ trang Công nợ: khoản mới mặc định chưa thu, chưa trả */ owed?: boolean
  onClose: () => void
  onSave: Save
  onDelete?: () => void
  /** nơi để hộp bên ngoài lấy cách đóng có hỏi lại */ bind?: RefObject<() => void>
  /** số tiền tính từ đơn nên chỉ đổi được ngày hẹn */ locked?: boolean
}

/** Chọn nguồn tiền. Mới có trên điện thoại. */
export const SourceField = ({ value, onChange }: { value?: Source; onChange: (s: Source) => void }) => (
  <Segmented value={value ?? ''} onValueChange={(v) => onChange(v as Source)}>
    <SegmentedItem value="cash">{SOURCE.cash}</SegmentedItem>
    <SegmentedItem value="bank">{SOURCE.bank}</SegmentedItem>
  </Segmented>
)

function ItemForm({
  item,
  initialKind = 'out',
  owed = false,
  onClose,
  onSave,
  onDelete,
  bind,
  locked = false,
}: FormProps) {
  /** Tiền khách còn phải trả thường là của đội nhóm. */
  const firstOf = (k: Kind) => (owed && k === 'in' ? TEAM : CATEGORIES[k][0])
  const [kind, setKind] = useState<Kind>(item?.kind ?? initialKind)
  const [name, setName] = useState(item?.name ?? '')
  const [amount, setAmount] = useState(item?.amount ?? 0)
  const [date, setDate] = useState(item?.date ?? (owed ? '' : dayAt(0)))
  const [done, setDone] = useState(item?.done ?? !owed)
  const [category, setCategory] = useState(item?.category ?? firstOf(initialKind))
  const [tried, setTried] = useState(false)
  const [plan, setPlan] = useState(true)
  const app = useApp(),
    [source, setSource] = useState<Source>('bank'),
    asksSource = app && !item && done
  const canPlan = !item && !owed && !done && kind === 'in' && SALES.includes(category) && !!date && offsetOf(date) > 0
  const verb = kind === 'in' ? 'thu' : 'trả'
  const errors = {
    name: !name.trim() && 'Nhập nội dung',
    amount: !amount && 'Nhập số tiền lớn hơn 0',
    date: !date
      ? done
        ? 'Chọn ngày'
        : `Chọn hạn ${verb}`
      : done && offsetOf(date) > 0 && 'Giao dịch đã xong không thể ở tương lai',
  }
  const hint = done
    ? 'Ghi vào sổ giao dịch, quỹ hôm nay thay đổi ngay.'
    : 'Khoản này nằm trong Công nợ, quỹ chưa đổi cho tới khi bạn đánh dấu đã xong.'
  /** Khoản đã thu thì ngày không ở tương lai, nên đổi trạng thái có thể phải đổi cả ngày. */
  const setState = (v: boolean) => {
    setDone(v)
    if (v && (!date || offsetOf(date) > 0)) setDate(dayAt(0))
    if (!v && date === dayAt(0)) setDate('')
  }
  const pickDate = (v: string) => {
    setDate(v)
    if (!item && offsetOf(v) > 0) setDone(false)
  }
  const guard = useLeave(useChanged([kind, name, amount, date, done, category, source]), onClose)
  // Hộp Thêm khoản nằm ngoài form này nên cần biết cách đóng có hỏi lại.
  useEffect(() => {
    if (bind) bind.current = guard.leave
  })
  const err = (m: string | false | undefined, id: string) =>
    tried && m ? (
      <span className="text-meta text-danger" id={id}>
        {m}
      </span>
    ) : null

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (!errors.name && !errors.amount && !errors.date)
          onSave(
            { kind, name: name.trim(), amount, date, category, done, ...(asksSource && { source }) },
            canPlan && plan,
          )
      }}
    >
      <div className="flex flex-col gap-4">
        {!locked && (
          <>
            <Segmented
              value={kind}
              onValueChange={(v) => {
                setKind(v as Kind)
                setCategory(firstOf(v as Kind))
              }}
            >
              <SegmentedItem value="in">Tiền vào</SegmentedItem>
              <SegmentedItem value="out">Tiền ra</SegmentedItem>
            </Segmented>
            {!item && (
              <div className="field">
                <span className="text-sm font-medium">Trạng thái</span>
                <Segmented value={done ? 'yes' : 'no'} onValueChange={(v) => setState(v === 'yes')}>
                  <SegmentedItem value="no">Chưa {verb}</SegmentedItem>
                  <SegmentedItem value="yes">Đã {verb}</SegmentedItem>
                </Segmented>
              </div>
            )}
            <div className="field">
              <label className="text-sm font-medium" htmlFor="name">
                Nội dung
              </label>
              <Input
                id="name"
                maxLength={80}
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-describedby="name-e"
              />
              {err(errors.name, 'name-e')}
            </div>
          </>
        )}
        <div className="two">
          {!locked && (
            <div className="field">
              <label className="text-sm font-medium" htmlFor="amount">
                Số tiền
              </label>
              <InputGroup>
                <InputGroupInput
                  id="amount"
                  inputMode="numeric"
                  autoComplete="off"
                  value={amount ? amount.toLocaleString('vi-VN') : ''}
                  aria-describedby="amount-e"
                  onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, '').slice(0, 12)))}
                />
                <InputGroupAddon align="inline-end">₫</InputGroupAddon>
              </InputGroup>
              {err(errors.amount, 'amount-e')}
            </div>
          )}
          <div className="field">
            <label className="text-sm font-medium" htmlFor="date">
              {done ? 'Ngày' : `Hạn ${verb}`}
            </label>
            <DatePicker id="date" value={date} onChange={pickDate} max={item?.done ? dayAt(0) : undefined} />
            {err(errors.date, 'date-e')}
          </div>
        </div>
        {!locked && (
          <div className="field">
            <label className="text-sm font-medium" htmlFor="category">
              Danh mục
            </label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-full" id="category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES[kind].map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {asksSource && (
          <div className="field">
            <span className="text-sm font-medium">Nguồn tiền</span>
            <SourceField value={source} onChange={setSource} />
          </div>
        )}
        {canPlan && (
          <label className="flex items-start gap-2 text-sm">
            <Checkbox className="mt-0.5" checked={plan} onCheckedChange={(v) => setPlan(v === true)} />
            <span>
              Đây là tiền bán hàng dự kiến
              <span className="block text-muted-foreground">Tiền bán thật trong kỳ sẽ được trừ dần vào khoản này.</span>
            </span>
          </label>
        )}
        {!item && <span className="text-meta text-muted-foreground">{hint}</span>}
        {bind && guard.asking && <LeaveBar guard={guard} />}
        <div className="flex justify-between gap-3" hidden={!!bind && guard.asking}>
          {onDelete ? (
            <Button variant="destructive" size="lg" type="button" onClick={onDelete}>
              Xoá
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <Button variant="secondary" size="lg" type="button" onClick={bind ? guard.leave : onClose}>
              Huỷ
            </Button>
            <Button variant={item ? 'soft' : 'default'} size="lg" type="submit">
              Lưu
            </Button>
          </div>
        </div>
      </div>
    </form>
  )
}

export function AddDialog({
  kind,
  owed,
  onClose,
  onSave,
}: {
  kind: Kind
  owed: boolean
  onClose: () => void
  onSave: Save
}) {
  const leave = useRef(onClose)
  return (
    <Dialog open onOpenChange={(o) => !o && leave.current()}>
      <DialogContent className="sm:max-w-[480px]" aria-describedby={undefined}>
        <DialogTitle>Thêm khoản</DialogTitle>
        <ItemForm item={null} initialKind={kind} owed={owed} onClose={onClose} onSave={onSave} bind={leave} />
      </DialogContent>
    </Dialog>
  )
}

/** Sửa một khoản trên điện thoại. Máy tính sửa ngay trong khung chi tiết. */
export function EditDialog({ onClose, ...form }: Omit<FormProps, 'initialKind' | 'owed' | 'bind'>) {
  const leave = useRef(onClose)
  return (
    <Dialog open onOpenChange={(o) => !o && leave.current()}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{form.locked ? 'Đổi ngày hẹn' : 'Sửa khoản'}</DialogTitle>
        <ItemForm {...form} onClose={onClose} bind={leave} />
      </DialogContent>
    </Dialog>
  )
}

export function itemStatus(item: Item) {
  const o = offsetOf(item.date)
  return item.done
    ? `Đã ${item.kind === 'in' ? 'thu' : 'trả'} ngày ${shortDate(item.date)}`
    : o < 0
      ? `Quá hạn ${-o} ngày`
      : o
        ? `Đến hạn ${shortDate(item.date)}, còn ${o} ngày`
        : 'Đến hạn hôm nay'
}

export const reminder = (t: Item, deposit?: number) =>
  `Chào ${t.name}, Sân Nhà Sport xin nhắc ${deposit ? `phần còn lại ${dong(t.amount)} (đã đặt cọc ${dong(deposit)})` : `khoản ${dong(t.amount)}`} hẹn ngày ${shortDate(t.date)}. Mình cho shop xin ngày chuyển khoản dự kiến nhé. Cảm ơn bạn!`

type PanelProps = Required<Omit<FormProps, 'item' | 'initialKind' | 'owed' | 'bind' | 'locked'>> & {
  item: Item
  onPin: () => void
  onDone: () => void
  onRemind: (text: string) => void
  orders: Order[]
  purchase?: Purchase
  onOpen: (id: string) => void
  plan?: { from: string; sold: number; left: number }
}

/** Chi tiết một khoản thu chi, kèm các đơn hàng tạo ra khoản đó. */
export function ItemPanel({
  item,
  onClose,
  onSave,
  onDelete,
  onDone,
  onRemind,
  onPin,
  orders,
  purchase,
  onOpen,
  plan,
}: PanelProps) {
  const deposit = item.done ? undefined : orders.find((x) => x.itemId === item.id)?.deposit?.amount
  const [text, setText] = useState(() => reminder(item, deposit))
  const o = offsetOf(item.date),
    late = !item.done && o < 0
  const status = itemStatus(item)
  /** Khoản tính từ đơn mà sửa hay xoá ở đây thì sổ lệch với doanh thu và kho. */
  const fixed =
    orders.length > 0
      ? `Số tiền tính từ ${orders.length === 1 ? 'đơn hàng' : 'các đơn'} ở trên nên không sửa hay xoá ở đây được. Muốn đổi thì mở đơn gốc.`
      : purchase
        ? `Số tiền tính từ đơn nhập ${purchase.code} nên không sửa hay xoá ở đây được. Muốn đổi thì mở đơn nhập.`
        : ''
  const pin = (
    <Button
      variant="ghost"
      size="icon"
      className={cn(item.pinned ? 'text-brand' : 'text-muted-foreground')}
      aria-label="Ghim ở thanh bên"
      aria-pressed={!!item.pinned}
      onClick={onPin}
    >
      <BookmarkSimpleIcon size={18} />
    </Button>
  )
  return (
    <Panel title={item.name} actions={pin} onClose={onClose}>
      <div className="money mt-1 text-display">
        {item.kind === 'in' ? '+' : '−'}
        {dong(plan ? plan.left : item.amount)}
      </div>
      <div className="mt-2 mb-6">
        <Badge variant={late ? 'danger' : 'default'}>{status}</Badge>
        {deposit && <p className="mt-2 text-meta text-muted-foreground">Khách đã đặt cọc {dong(deposit)}.</p>}
      </div>
      {!item.done && (
        <Button size="lg" className="w-full" onClick={onDone}>
          {item.kind === 'in' ? 'Đã thu' : 'Đã trả'}
        </Button>
      )}
      {!item.done && item.kind === 'in' && item.category === TEAM && (
        <div className="mt-6">
          <div className="flex mb-1 items-baseline justify-between">
            <label className="text-sm font-medium" htmlFor="remind">
              Lời nhắc
            </label>
            <span className="text-meta text-muted-foreground">
              {item.reminded ? `Đã nhắc ${shortDate(item.reminded)}` : 'Chưa nhắc lần nào'}
            </span>
          </div>
          <Textarea id="remind" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
          <Button variant="soft" size="lg" className="mt-2" onClick={() => onRemind(text)}>
            <CopyIcon size={16} />
            Chép lời nhắc
          </Button>
        </div>
      )}
      {plan && (
        <div className="note">
          <div className="text-sm">
            Dự kiến {dong(item.amount)} từ {shortDate(plan.from)} đến {shortDate(item.date)}. Đã bán {dong(plan.sold)},{' '}
            {plan.left ? `còn ${dong(plan.left)} trong dự báo.` : 'đủ mức dự kiến.'}
          </div>
        </div>
      )}
      {purchase && (
        <div className="note">
          <div className="text-sm">
            Đơn nhập {purchase.code}, {countOf(purchase.lines)} món
          </div>
          <Button variant="link" size="sm" className="px-0" onClick={() => onOpen(purchase.id)}>
            Xem đơn nhập
          </Button>
        </div>
      )}
      {orders.length > 0 && (
        <div className="mt-6">
          <div className="mb-1 text-label">{orders.length === 1 ? 'Từ đơn hàng' : `Gồm ${orders.length} đơn hàng`}</div>
          <ul className="lines">
            {orders.slice(0, 5).map((o) => (
              <li key={o.id}>
                <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(o.id)}>
                  {o.code}
                </Button>
                <span>{o.customer}</span>
                <b className="money">{dong(totalOf(o.lines))}</b>
              </li>
            ))}
          </ul>
          {orders.length > 5 && <p className="mt-2 text-meta text-muted-foreground">và {orders.length - 5} đơn khác</p>}
        </div>
      )}
      <Separator className="my-6" />
      {fixed && <p className="mb-4 text-sm text-muted-foreground">{fixed}</p>}
      {!(fixed && item.done) && (
        <ItemForm
          item={item}
          locked={!!fixed}
          onClose={onClose}
          onSave={onSave}
          onDelete={fixed ? undefined : onDelete}
        />
      )}
    </Panel>
  )
}
