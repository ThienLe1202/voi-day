import { CheckIcon, DotsThreeIcon, MapPinIcon, PhoneIcon, UserIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Cell, ListGroup, Page } from '@/components/mobile'
import { ChannelIcon } from '../Channels'
import { Track, isTracked, when } from '../OrderPage'
import { type PackPageProps, source, usePacking } from '../Packing'
import { PickScan } from '../PickScan'
import { Thumb } from '../Products'
import { dong, offsetOf, shortDate } from '../data'
import { STATUS, countOf, findVariant, payName, timeline, totalOf } from '../shop'

/** Trang một đơn cho nhân viên trên điện thoại: chạm từng món để đánh dấu đã lấy, việc chính ở đáy màn. */
export function StaffOrder({
  order: o,
  book,
  onSwap,
  onSend,
  onMissing,
  onPrint,
  onBack,
}: Omit<PackPageProps, 'from'> & { onBack: () => void }) {
  const { got, setGot, all, short, pack, store, homeless, phone, left, picking } = usePacking(o, book)
  const printable = pack || o.status === 'ship'
  return (
    <Page
      title={`Đơn ${o.code}`}
      onBack={onBack}
      actions={
        (printable || onSwap) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="m-icon" aria-label="Việc khác với đơn này">
                <DotsThreeIcon size={24} weight="bold" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {printable && <DropdownMenuItem onSelect={onPrint}>In phiếu gửi</DropdownMenuItem>}
              {onSwap && <DropdownMenuItem onSelect={onSwap}>Đổi trả đơn này</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      }
      footer={
        picking && (
          <>
            {left.length > 0 && (
              <Button variant="secondary" onClick={() => onMissing(left.map((l) => l.variant))}>
                Báo thiếu hàng
              </Button>
            )}
            <Button disabled={homeless || left.length > 0} onClick={onSend}>
              Giao vận chuyển
            </Button>
          </>
        )
      }
    >
      <section className="m-block" aria-label="Tình trạng đơn">
        <p className="text-title">{STATUS[o.status].label}</p>
        <p className="mt-1 text-muted-foreground">{when(o)}</p>
        {o.status === 'new' && <p className="mt-1 text-muted-foreground">Chủ shop chưa xác nhận đơn này.</p>}
        {o.reason && <p className="mt-1 text-muted-foreground">Lý do: {o.reason.toLowerCase()}.</p>}
        {isTracked(o) && <Track order={o} marks={timeline(book, o, short)} />}
      </section>

      {pack && short && (
        <section className="m-block m-alert" role="status">
          <h2 className="text-inherit!">{o.missing ? 'Đã báo không tìm thấy hàng' : 'Kho không đủ hàng'}</h2>
          <p className="mt-1">
            {o.missing
              ? 'Chủ shop thấy đơn này trong mục Thiếu hàng.'
              : 'Để đơn này lại, khi hàng về thì đóng gói sau.'}
          </p>
          {o.missing && (
            <Button variant="outline" size="lg" className="mt-3 text-foreground" onClick={() => onMissing([])}>
              Đã tìm thấy hàng
            </Button>
          )}
        </section>
      )}

      {picking && (
        <section className="m-block">
          <h2 className="pb-3">Kiểm món vừa lấy</h2>
          <PickScan book={book} lines={o.lines} got={got} onGot={setGot} />
        </section>
      )}
      <ListGroup
        card
        title={picking ? `Đã lấy ${got.length} trên ${o.lines.length} loại` : `${countOf(o.lines)} sản phẩm`}
      >
        {o.lines.map((l) => {
          const { product, variant } = findVariant(book, l.variant),
            have = short?.[l.variant],
            on = got.includes(l.variant)
          return (
            <Cell
              key={l.variant}
              media={
                <>
                  {picking && (
                    <span className="m-tick">
                      <CheckIcon size={14} weight="bold" />
                    </span>
                  )}
                  <Thumb p={product} color={variant.name} />
                </>
              }
              title={product.name}
              value={`× ${l.qty}`}
              note={pack ? `${variant.name}, ${product.sku}` : variant.name}
              foot={
                have !== undefined ? (
                  <em>{o.missing?.includes(l.variant) ? 'Không tìm thấy' : `Chỉ giữ được ${have} trên ${l.qty}`}</em>
                ) : (
                  pack && <span className="first-letter:uppercase">{source(all[l.variant], l.qty)}</span>
                )
              }
              picked={picking ? on : undefined}
              onPress={
                picking ? () => setGot(on ? got.filter((x) => x !== l.variant) : [...got, l.variant]) : undefined
              }
            />
          )
        })}
      </ListGroup>
      {picking && (
        <p className="m-hint">
          {homeless
            ? 'Đơn chưa có địa chỉ. Nhờ chủ shop thêm rồi mới giao được.'
            : left.length
              ? 'Quét mã hoặc chạm vào món đã lấy. Món nào không tìm thấy thì để trống rồi bấm Báo thiếu hàng.'
              : 'Đã lấy đủ, giao cho vận chuyển được.'}
        </p>
      )}

      <ListGroup card title={store ? 'Khách hàng' : 'Người nhận'}>
        <Cell media={<UserIcon size={20} />} title={o.customer} />
        {phone && (
          <Cell media={<PhoneIcon size={20} />} title={phone} note="Gọi" href={`tel:${phone.replace(/\s/g, '')}`} />
        )}
        {!store && (
          <Cell
            media={<MapPinIcon size={20} />}
            title={homeless ? <span className="text-danger">Chưa có địa chỉ</span> : o.place}
            note={o.note && <span>Ghi chú: {o.note}</span>}
          />
        )}
        <Cell
          media={<ChannelIcon c={o.channel} size={20} />}
          title={o.channel}
          note={offsetOf(o.date) ? `Đặt ngày ${shortDate(o.date)}` : 'Đặt hôm nay'}
        />
      </ListGroup>

      {store && (
        <section className="m-block">
          <dl className="m-sums">
            <div>
              <dt>Tổng tiền</dt>
              <dd className="money">{dong(totalOf(o.lines))}</dd>
            </div>
            <div>
              <dt>Trả bằng</dt>
              <dd>{payName(o)}</dd>
            </div>
          </dl>
        </section>
      )}
    </Page>
  )
}
