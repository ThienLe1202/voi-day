import { useState } from 'react'
import { CopyIcon, DotsThreeIcon, MapPinIcon, NoteIcon, PhoneIcon, UserIcon, WalletIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Cell, ListGroup, Page, Sheet } from '@/components/mobile'
import { type OrderPageProps, Track, isTracked, orderFacts, refundNote, when } from '../OrderPage'
import { Thumb } from '../Products'
import { dong, shortDate } from '../data'
import { PAY, STATUS, canReopen, countOf, findVariant, isOut, isSale, netOf, noPlace, payName, totalOf } from '../shop'

/** Sửa một dòng chữ của đơn: địa chỉ thì bắt buộc có, ghi chú thì để trống được. */
function TextSheet({
  title,
  value,
  placeholder,
  max,
  required,
  save,
  onClose,
  onSave,
}: {
  title: string
  value: string
  placeholder: string
  max: number
  required?: boolean
  save: string
  onClose: () => void
  onSave: (text: string) => void
}) {
  const [text, setText] = useState(value)
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (required && !text.trim()) return
          onSave(text.trim())
          onClose()
        }}
      >
        <Input
          autoFocus
          className="h-12"
          aria-label={title}
          placeholder={placeholder}
          maxLength={max}
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div data-actions="" className="flex">
          <Button type="submit" disabled={required && !text.trim()}>
            {save}
          </Button>
        </div>
      </form>
    </Sheet>
  )
}

export function OrderDetail({
  order: o,
  book,
  item,
  onBack,
  onOpen,
  onStatus,
  onFound,
  onBuy,
  onAsk,
  onReopen,
  onPlace,
  onNote,
  onCopy,
}: Omit<OrderPageProps, 'from'> & { onBack: () => void }) {
  const [placing, setPlacing] = useState(false)
  const [noting, setNoting] = useState(false)
  const { next, short, taken, lacking, coming, unbought, arriving, marks, store, waiting, phone, money } = orderFacts(
    book,
    o,
    item,
  )
  const lost = noPlace(o),
    /** đơn chờ đóng gói mà thiếu hàng hoặc thiếu địa chỉ thì chưa gửi được */ stuck =
      o.status === 'pack' && (!!short || lost)
  const buy = () =>
    unbought &&
    onBuy(
      findVariant(book, unbought).product.id,
      lacking.filter((id) => !coming(id)),
    )
  /** Nút chính luôn là việc làm được ngay để đơn đi tiếp. */
  const main: [string, () => void] | null = stuck
    ? unbought
      ? ['Nhập hàng', buy]
      : arriving
        ? [`Xem đơn nhập ${arriving.code}`, () => onOpen(arriving.id)]
        : lost
          ? ['Thêm địa chỉ', () => setPlacing(true)]
          : null
    : next
      ? [next.label, () => onStatus(next.to)]
      : o.status === 'back'
        ? ['Đã nhận hàng hoàn', () => onAsk('got')]
        : null
  const returnable = isOut(o.status) && o.status !== 'back',
    more = waiting || returnable || canReopen(o)

  return (
    <>
      <Page
        title={`Đơn ${o.code}`}
        onBack={onBack}
        actions={
          more && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="m-icon" aria-label="Việc khác với đơn này">
                  <DotsThreeIcon size={24} weight="bold" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canReopen(o) && <DropdownMenuItem onSelect={onReopen}>Mở lại đơn</DropdownMenuItem>}
                {returnable && (
                  <DropdownMenuItem variant="destructive" onSelect={() => onAsk(store ? 'store' : 'back')}>
                    Khách hoàn hàng
                  </DropdownMenuItem>
                )}
                {waiting && (
                  <DropdownMenuItem variant="destructive" onSelect={() => onAsk('cancel')}>
                    Huỷ đơn
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
        footer={main && <Button onClick={main[1]}>{main[0]}</Button>}
      >
        <section className="m-block" aria-label="Hành trình đơn">
          <p className="text-title">{STATUS[o.status].label}</p>
          <p className="mt-1 text-muted-foreground">{when(o)}</p>
          {isTracked(o) && <Track order={o} marks={marks} />}
        </section>

        {short && (
          <section className="m-block m-alert" role="status">
            <h2 className="text-inherit!">Thiếu hàng</h2>
            <p className="mt-1">
              {o.missing
                ? `Nhân viên đóng gói báo không tìm thấy ${o.missing
                    .map((id) => {
                      const f = findVariant(book, id)
                      return `${f.product.name}, ${f.variant.name}`
                    })
                    .join('; ')}.`
                : `${taken ? 'Hàng trong kho đang giữ cho đơn đặt trước.' : 'Kho không đủ hàng.'} ${
                    arriving
                      ? `Hàng đang về, hẹn giao ${shortDate(arriving.expected)}.`
                      : 'Nhập thêm rồi mới gửi được đơn này.'
                  }`}
            </p>
            {(o.missing || !stuck) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {o.missing && (
                  <Button variant="outline" size="lg" className="text-foreground" onClick={onFound}>
                    Đã tìm thấy hàng
                  </Button>
                )}
                {!stuck && unbought && (
                  <Button variant="outline" size="lg" className="text-foreground" onClick={buy}>
                    Nhập hàng
                  </Button>
                )}
                {!stuck && arriving && (
                  <Button variant="outline" size="lg" className="text-foreground" onClick={() => onOpen(arriving.id)}>
                    Xem đơn nhập {arriving.code}
                  </Button>
                )}
              </div>
            )}
          </section>
        )}

        <ListGroup card title={`${countOf(o.lines)} sản phẩm`}>
          {o.lines.map((l) => {
            const { product, variant } = findVariant(book, l.variant),
              have = short?.[l.variant]
            return (
              <Cell
                key={l.variant}
                media={<Thumb p={product} color={variant.name} />}
                title={product.name}
                note={variant.name}
                foot={
                  <>
                    <span className="money">
                      {l.qty} × {dong(l.price)}
                    </span>
                    {have !== undefined && (
                      <em>
                        Chỉ giữ được {have} trên {l.qty}
                      </em>
                    )}
                  </>
                }
                chevron
                onPress={() => onOpen(product.id)}
              />
            )
          })}
        </ListGroup>

        <ListGroup card title="Khách hàng">
          <Cell
            media={<UserIcon size={20} />}
            title={o.customer}
            chevron={!!o.customerId}
            onPress={o.customerId ? () => onOpen(o.customerId!) : undefined}
          />
          {phone && (
            <Cell media={<PhoneIcon size={20} />} title={phone} note="Gọi" href={`tel:${phone.replace(/\s/g, '')}`} />
          )}
          {!store && (
            <Cell
              media={<MapPinIcon size={20} />}
              title={lost ? <span className="text-danger">Chưa có địa chỉ</span> : o.place}
              note={waiting ? (lost ? 'Thêm rồi mới giao cho vận chuyển được' : 'Sửa địa chỉ') : undefined}
              chevron={waiting}
              onPress={waiting ? () => setPlacing(true) : undefined}
            />
          )}
          {!store && !lost && (
            <Cell
              media={<CopyIcon size={20} />}
              title="Chép địa chỉ"
              onPress={() => onCopy(o.place, 'Đã chép địa chỉ')}
            />
          )}
          {!store && (waiting || o.note) && (
            <Cell
              media={<NoteIcon size={20} />}
              title={o.note ?? 'Thêm ghi chú giao hàng'}
              note={o.note && 'Ghi chú giao hàng'}
              chevron={waiting}
              onPress={waiting ? () => setNoting(true) : undefined}
            />
          )}
          {store && o.customerId && o.place !== 'Mua tại cửa hàng' && (
            <Cell media={<MapPinIcon size={20} />} title={o.place} />
          )}
        </ListGroup>

        <section className="m-block">
          <h2>Tiền đơn hàng</h2>
          <dl className="m-sums mt-2">
            <div>
              <dt>Tổng tiền</dt>
              <dd className="money">{dong(totalOf(o.lines))}</dd>
            </div>
            {isSale(o) && (
              <>
                <div>
                  <dt>{o.fee ? 'Phí kênh ước tính' : 'Phí kênh'}</dt>
                  <dd className="money">{o.fee ? `−${dong(o.fee)}` : 'Không có'}</dd>
                </div>
                <div className="net">
                  <dt>Thực nhận</dt>
                  <dd className="money">{dong(netOf(o))}</dd>
                </div>
              </>
            )}
          </dl>
          <div className="grid gap-1 text-meta text-muted-foreground not-empty:mt-2">
            {o.partOf && <p>Khách trả một phần của đơn {o.partOf}.</p>}
            {o.swapFor && <p>Đổi hàng từ đơn {o.swapFor}.</p>}
            {o.reason && <p>Lý do: {o.reason.toLowerCase()}.</p>}
            {!isSale(o) && <p>{refundNote(o, item)}</p>}
          </div>
        </section>

        {(o.pay || money) && (
          <ListGroup card title="Thanh toán">
            <Cell
              media={<WalletIcon size={20} />}
              title={
                o.pay
                  ? o.deposit
                    ? `Đặt cọc ${dong(o.deposit.amount)} bằng ${PAY[o.deposit.by].toLowerCase()}`
                    : payName(o)
                  : money
              }
              note={
                o.pay &&
                (o.due && isSale(o) && item && !item.done
                  ? `Còn phải thu ${dong(item.amount)}, hẹn trả ${shortDate(item.date)}`
                  : money)
              }
              foot={isOut(o.status) && item ? item.name : undefined}
              chevron={isOut(o.status) && !!item}
              onPress={isOut(o.status) && item ? () => onOpen(item.id) : undefined}
            />
          </ListGroup>
        )}
      </Page>
      {placing && (
        <TextSheet
          title="Địa chỉ giao hàng"
          value={lost ? '' : o.place}
          placeholder="Số nhà, đường, quận, tỉnh thành"
          max={80}
          required
          save="Lưu địa chỉ"
          onClose={() => setPlacing(false)}
          onSave={onPlace}
        />
      )}
      {noting && (
        <TextSheet
          title="Ghi chú giao hàng"
          value={o.note ?? ''}
          placeholder="Ví dụ: gọi trước khi giao"
          max={120}
          save="Lưu ghi chú"
          onClose={() => setNoting(false)}
          onSave={onNote}
        />
      )}
    </>
  )
}
