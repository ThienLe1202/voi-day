import { type ComponentProps, useState } from 'react'
import { BankIcon, CopyIcon, MoneyIcon, PhoneIcon, TruckIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Cell, ListGroup, PageContent } from '@/components/mobile'
import { EditDialog, type ItemPanel, PlanFacts, SourceField, itemStatus, reminder } from '../ItemDialog'
import { type Source, dong, offsetOf, shortDate } from '../data'
import { PAY, TEAM, countOf, totalOf } from '../shop'
import { SOURCE, type Split } from '../source'
import { SignedMoney } from '../views'

const FEW = 5
type Props = Omit<ComponentProps<typeof ItemPanel>, 'onPin' | 'onDone'> & {
  onDone: (source?: Source) => void
  onSource: (source: Source) => void
  /** nguồn tiền đọc được từ đơn, có thì không cần chọn */ split?: Split
}

/** Chi tiết một khoản thu chi trên điện thoại. */
export function ItemDetail({
  item,
  onClose,
  onSave,
  onDelete,
  onDone,
  onSource,
  split,
  onRemind,
  orders,
  purchase,
  onOpen,
  plan,
  phone,
}: Props) {
  const deposit = item.done ? undefined : orders.find((x) => x.itemId === item.id)?.deposit?.amount
  const [source, setSource] = useState<Source | undefined>(item.source ?? (item.done ? undefined : 'bank'))
  const [text, setText] = useState(() => reminder(item, deposit))
  const [shown, setShown] = useState(FEW)
  const [editing, setEditing] = useState(false)
  const amount = plan ? plan.left : item.amount,
    late = !item.done && offsetOf(item.date) < 0,
    /** số tiền lấy từ đơn nên không sửa ở đây */ locked = orders.length > 0 || !!purchase
  const gross = orders.reduce((n, o) => n + totalOf(o.lines), 0),
    fee = orders.reduce((n, o) => n + (o.fee ?? 0), 0)
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <PageContent
        grouped
        title={item.name}
        aria-describedby={undefined}
        actions={
          !(locked && item.done) && (
            <button type="button" className="m-text" onClick={() => setEditing(true)}>
              {locked ? 'Đổi ngày' : 'Sửa'}
            </button>
          )
        }
        footer={
          !item.done && (
            <Button onClick={() => onDone(split ? undefined : source)}>
              {item.kind === 'in' ? 'Đã thu' : 'Đã trả'}
            </Button>
          )
        }
      >
        <section className="m-block">
          <p className="text-display">
            <SignedMoney n={item.kind === 'in' ? amount : -amount} />
          </p>
          <Badge className="mt-2" variant={late ? 'danger' : 'default'}>
            {itemStatus(item)}
          </Badge>
          <dl className="m-sums pt-4">
            <div>
              <dt>Danh mục</dt>
              <dd>{item.category}</dd>
            </div>
            {fee > 0 && gross - fee === item.amount && (
              <>
                <div>
                  <dt>Tổng tiền đơn</dt>
                  <dd className="money">{dong(gross)}</dd>
                </div>
                <div>
                  <dt>Phí kênh ({((fee / gross) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%)</dt>
                  <dd className="money">−{dong(fee)}</dd>
                </div>
              </>
            )}
            {!!deposit && (
              <div>
                <dt>Khách đã đặt cọc</dt>
                <dd className="money">{dong(deposit)}</dd>
              </div>
            )}
          </dl>
          {plan && <PlanFacts item={item} plan={plan} />}
        </section>

        {split ? (
          <ListGroup card title="Nguồn tiền">
            {(['cash', 'bank'] as const).map(
              (k) =>
                split[k] > 0 && (
                  <Cell
                    key={k}
                    media={k === 'cash' ? <MoneyIcon size={20} /> : <BankIcon size={20} />}
                    title={SOURCE[k]}
                    value={dong(split[k])}
                  />
                ),
            )}
          </ListGroup>
        ) : (
          <section className="m-block">
            <h2 className="pb-3">Nguồn tiền</h2>
            <SourceField
              value={source}
              onChange={(v) => {
                setSource(v)
                if (item.done) onSource(v)
              }}
            />
          </section>
        )}

        {!item.done && item.kind === 'in' && item.category === TEAM && (
          <section className="m-block">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 id="remind-title">Lời nhắc</h2>
              <span className="text-meta text-muted-foreground">
                {item.reminded ? `Đã nhắc ${shortDate(item.reminded)}` : 'Chưa nhắc lần nào'}
              </span>
            </div>
            <Textarea aria-labelledby="remind-title" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
            <Button variant="soft" size="lg" className="mt-3 h-11 w-full" onClick={() => onRemind(text)}>
              <CopyIcon size={16} />
              Chép lời nhắc
            </Button>
          </section>
        )}

        {!item.done && item.kind === 'in' && phone && (
          <ListGroup card>
            <Cell media={<PhoneIcon size={20} />} title={phone} note="Gọi" href={`tel:${phone.replace(/\s/g, '')}`} />
          </ListGroup>
        )}
        {purchase && (
          <ListGroup card title="Từ đơn nhập">
            <Cell
              media={<TruckIcon size={20} />}
              title={purchase.code}
              note={`${countOf(purchase.lines)} món`}
              value={dong(totalOf(purchase.lines))}
              chevron
              onPress={() => onOpen(purchase.id)}
            />
          </ListGroup>
        )}
        {orders.length > 0 && (
          <ListGroup card title={orders.length === 1 ? 'Từ đơn hàng' : `Gồm ${orders.length} đơn hàng`}>
            {orders.slice(0, shown).map((o) => (
              <Cell
                key={o.id}
                title={o.code}
                value={dong(totalOf(o.lines))}
                note={
                  <span>
                    {o.pay
                      ? `${o.customer}, ${(o.pay === 'later' ? PAY.later : SOURCE[o.pay]).toLowerCase()}`
                      : o.customer}
                  </span>
                }
                chevron
                onPress={() => onOpen(o.id)}
              />
            ))}
            {orders.length > shown && (
              <li>
                <button type="button" className="m-more" onClick={() => setShown(orders.length)}>
                  Xem thêm {orders.length - shown} đơn
                </button>
              </li>
            )}
          </ListGroup>
        )}
        {locked && (
          <p className="m-hint">
            {orders.length ? 'Giao dịch tự động tổng hợp từ đơn hàng.' : 'Giao dịch tự động tạo từ đơn nhập.'} Chọn đơn
            ở trên để chỉnh sửa.
          </p>
        )}
        {editing && (
          <EditDialog
            item={item}
            locked={locked}
            onClose={() => setEditing(false)}
            onSave={onSave}
            onDelete={locked ? undefined : onDelete}
          />
        )}
      </PageContent>
    </Dialog>
  )
}
