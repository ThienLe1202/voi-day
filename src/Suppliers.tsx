import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DownloadSimpleIcon, PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react'
import { Panel } from './Panel'
import { useChanged, useLeave } from './Leave'
import { Actions, Thumb } from './Products'
import { type Book, byDate, dong, millions, offsetOf, shortDate, sum } from './data'
import { type Purchase, type Supplier, countOf, findVariant, receivedLines, totalOf } from './shop'
import { Cell, ListGroup, useApp } from '@/components/mobile'
import { Name, PageHead, Row, Stats } from './views'

export type SupplyTab = 'orders' | 'suppliers'
const isLate = (o: Purchase) => o.status === 'wait' && offsetOf(o.expected) < 0
const missing = (o: Purchase) => (o.status === 'got' ? countOf(o.lines) - countOf(receivedLines(o)) : 0)
const counted = (o: Purchase) =>
  missing(o) ? `${countOf(receivedLines(o))}/${countOf(o.lines)}` : String(countOf(o.lines))
const PurchaseBadge = ({ o }: { o: Purchase }) =>
  missing(o) ? (
    <Badge variant="warning">Nhận thiếu {missing(o)}</Badge>
  ) : o.status === 'got' ? (
    <Badge variant="success">Đã nhận</Badge>
  ) : o.status === 'cancel' ? (
    <Badge>Đã huỷ</Badge>
  ) : isLate(o) ? (
    <Badge variant="danger">Trễ {-offsetOf(o.expected)} ngày</Badge>
  ) : (
    <Badge variant="moving">Đang về</Badge>
  )
const contents = (b: Book, o: Purchase) => {
  const names = [...new Set(o.lines.map((l) => findVariant(b, l.variant).product.name))]
  return names[0] + (names.length > 1 ? ` và ${names.length - 1} sản phẩm khác` : '')
}
/** Tiền nhà cung cấp còn nợ shop vì giao thiếu hàng đã trả tiền. */
const owedBy = (b: Book, id?: string) =>
  b.items.filter((t) => t.supplierId && (!id || t.supplierId === id) && !t.done && t.kind === 'in').sort(byDate)
const owing = (b: Book, id: string) =>
  b.items.filter((t) => t.supplierId === id && !t.done && t.kind === 'out').sort(byDate)

type Props = {
  book: Book
  tab: SupplyTab
  setTab: (t: SupplyTab) => void
  openId: string | null
  onOpen: (id: string) => void
  onNew: () => void
}

export function SuppliersView({ book, tab, setTab, openId, onOpen, onNew }: Props) {
  const app = useApp()
  const coming = book.purchases.filter((o) => o.status === 'wait'),
    late = coming.filter(isLate)
  const debt = book.items.filter((t) => t.supplierId && !t.done && t.kind === 'out')
  /** khoản nợ không gắn với đơn nhập nào trong danh sách bên dưới */ const older = debt.filter(
      (t) => !book.purchases.some((o) => o.itemId === t.id),
    ),
    /** khoản sớm nhất nằm ngay ngoài 7 ngày, để số 0 không làm chủ quan */ next = debt
      .filter((t) => offsetOf(t.date) > 7 && offsetOf(t.date) <= 14)
      .sort(byDate)[0]
  const spent = book.items.filter((t) => t.supplierId && t.kind === 'out' && t.done && offsetOf(t.date) > -30)
  const credit = sum(owedBy(book))
  const nameOf = (id: string) => book.suppliers.find((x) => x.id === id)?.name ?? ''
  return (
    <>
      <PageHead
        title={
          coming.length
            ? [
                [1, String(coming.length)],
                [3, 'đơn nhập'],
                [4, 'đang'],
                [2, 'về'],
              ]
            : 'Không có đơn nhập nào đang về'
        }
        note={
          late.length
            ? `${late.map((o) => `${o.code} của ${nameOf(o.supplierId)}`).join(', ')} đã quá ngày hẹn giao.`
            : 'Mọi đơn nhập đều đúng hẹn.'
        }
      />
      <Stats
        items={[
          ['Hàng đang về', String(coming.reduce((s, o) => s + countOf(o.lines), 0))],
          [
            'Còn phải trả',
            millions(sum(debt)),
            false,
            older.length
              ? `${debt.length} khoản: ${debt.length - older.length} đơn nhập ${millions(sum(debt) - sum(older))}, ${older.length} khoản khác ${millions(sum(older))}`
              : `${debt.length} khoản`,
          ],
          [
            app ? 'Phải trả trong 7 ngày' : 'Trong 7 ngày tới',
            millions(sum(debt.filter((t) => offsetOf(t.date) <= 7))),
            false,
            next && (
              <span className="text-warning">
                Sắp đến hạn {shortDate(next.date)}: {millions(next.amount)}
              </span>
            ),
          ],
          ['Đã trả 30 ngày qua', millions(sum(spent))],
          ...(credit ? [['Nhà cung cấp còn nợ', millions(credit)] as [string, string]] : []),
        ]}
      />
      <Tabs className="gap-0" value={tab} onValueChange={(v) => setTab(v as SupplyTab)}>
        <div className="mb-4 flex flex-wrap-reverse items-end justify-between gap-3">
          <TabsList variant="line">
            <TabsTrigger value="orders">
              Đơn nhập<span className="count">{book.purchases.length}</span>
            </TabsTrigger>
            <TabsTrigger value="suppliers">
              Nhà cung cấp<span className="count">{book.suppliers.length}</span>
            </TabsTrigger>
          </TabsList>
          {tab === 'suppliers' && !app && (
            <Button variant="secondary" size="sm" onClick={onNew}>
              <PlusIcon size={14} />
              Thêm nhà cung cấp
            </Button>
          )}
        </div>
        <TabsContent value={tab} className="min-w-0">
          {app ? (
            tab === 'orders' ? (
              <ListGroup>
                {book.purchases.map((o) => (
                  <Cell
                    key={o.id}
                    title={nameOf(o.supplierId)}
                    value={dong(totalOf(o.lines))}
                    note={<span>{contents(book, o)}</span>}
                    foot={`${o.code}, ${o.got ? `nhận ${shortDate(o.got)}` : `hẹn ${shortDate(o.expected)}`}`}
                    badges={<PurchaseBadge o={o} />}
                    onPress={() => onOpen(o.id)}
                  />
                ))}
              </ListGroup>
            ) : (
              <ListGroup
                title={`${book.suppliers.length} nhà cung cấp`}
                end={
                  <button type="button" className="m-text" onClick={onNew}>
                    Thêm
                  </button>
                }
              >
                {book.suppliers.map((x) => {
                  const list = owing(book, x.id)
                  return (
                    <Cell
                      key={x.id}
                      title={x.name}
                      value={list.length ? dong(sum(list)) : undefined}
                      note={<span>{x.supplies || 'Chưa ghi mặt hàng'}</span>}
                      noteEnd={
                        <span className="m-cell-note">{list[0] ? `Trả ${shortDate(list[0].date)}` : 'Không nợ'}</span>
                      }
                      onPress={() => onOpen(x.id)}
                    />
                  )
                })}
              </ListGroup>
            )
          ) : tab === 'orders' ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Đơn nhập</TableHead>
                  <TableHead className="wide">Sản phẩm</TableHead>
                  <TableHead className="wide text-right">Số lượng</TableHead>
                  <TableHead className="wide">Hẹn giao</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Tổng tiền</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {book.purchases.map((o) => (
                  <Row key={o.id} t={o} openId={openId} onOpen={onOpen}>
                    <Name t={{ name: o.code }}>
                      <div className="text-meta text-muted-foreground">{nameOf(o.supplierId)}</div>
                    </Name>
                    <TableCell className="wide">{contents(book, o)}</TableCell>
                    <TableCell className="wide num text-right">{counted(o)}</TableCell>
                    <TableCell className="wide">
                      <span className="text-muted-foreground">{shortDate(o.expected)}</span>
                    </TableCell>
                    <TableCell>
                      <PurchaseBadge o={o} />
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="money font-semibold">{dong(totalOf(o.lines))}</span>
                    </TableCell>
                  </Row>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nhà cung cấp</TableHead>
                  <TableHead className="wide">Điện thoại</TableHead>
                  <TableHead className="wide">Thời hạn trả</TableHead>
                  <TableHead className="wide">Trả gần nhất</TableHead>
                  <TableHead className="text-right">Còn phải trả</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {book.suppliers.map((x) => {
                  const list = owing(book, x.id)
                  return (
                    <Row key={x.id} t={x} openId={openId} onOpen={onOpen}>
                      <Name t={x}>
                        <div className="text-meta text-muted-foreground">{x.supplies || 'Chưa ghi mặt hàng'}</div>
                      </Name>
                      <TableCell className="wide num">
                        <span className="text-muted-foreground">{x.phone || 'Chưa có'}</span>
                      </TableCell>
                      <TableCell className="wide">
                        <span className="text-muted-foreground">{x.terms ? `${x.terms} ngày` : 'Trả ngay'}</span>
                      </TableCell>
                      <TableCell className="wide">
                        <span className="text-muted-foreground">{list[0] ? shortDate(list[0].date) : 'Không nợ'}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="money font-semibold">{millions(sum(list))}</span>
                      </TableCell>
                    </Row>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </TabsContent>
      </Tabs>
    </>
  )
}

export function PurchasePanel({
  purchase: o,
  book,
  onClose,
  onOpen,
  onReceive,
  onCancel,
}: {
  purchase: Purchase
  book: Book
  onClose: () => void
  onOpen: (id: string) => void
  onReceive: (actual: Record<string, number>) => void
  onCancel: () => void
}) {
  const [qty, setQty] = useState<Record<string, string>>({})
  const actual = Object.fromEntries(
      o.lines.map((l) => [l.variant, qty[l.variant] === undefined ? l.qty : Number(qty[l.variant])]),
    ),
    got = Object.values(actual).reduce((a, b) => a + b, 0),
    total = countOf(o.lines)
  const supplier = book.suppliers.find((x) => x.id === o.supplierId)!,
    item = book.items.find((t) => t.id === o.itemId),
    owed = book.items.find((t) => t.id === o.owedId),
    lost = totalOf(o.lines) - totalOf(receivedLines(o)),
    wait = o.status === 'wait'
  return (
    <Panel title={`Đơn nhập ${o.code}`} onClose={onClose}>
      <div className="money mt-1 text-display">{dong(totalOf(o.lines))}</div>
      <div className="flex mt-2 mb-6">
        <PurchaseBadge o={o} />
      </div>
      {wait && (
        <>
          <Button size="lg" className="w-full" disabled={!got} onClick={() => onReceive(actual)}>
            <DownloadSimpleIcon size={16} />
            {got === total ? `Nhận đủ ${total} món` : `Nhận ${got} trên ${total} món`}
          </Button>
          <p className="mt-2 text-meta text-muted-foreground">Sửa số thực nhận nếu hàng về thiếu.</p>
        </>
      )}
      <ul className="lines" style={{ marginTop: 12 }}>
        {o.lines.map((l) => {
          const { product, variant } = findVariant(book, l.variant)
          return (
            <li key={l.variant}>
              <Thumb p={product} color={variant.name} />
              <span>
                <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(product.id)}>
                  {product.name}
                </Button>
                <small>
                  {variant.name}, {dong(l.price)}
                </small>
              </span>
              {wait ? (
                <Input
                  className="qty h-8 w-11 px-1 text-center"
                  inputMode="numeric"
                  aria-label={`Thực nhận ${product.name}, ${variant.name}`}
                  value={qty[l.variant] ?? l.qty}
                  onChange={(e) => setQty({ ...qty, [l.variant]: e.target.value.replace(/\D/g, '').slice(0, 5) })}
                />
              ) : (
                <b>{o.received ? `${o.received[l.variant]}/${l.qty}` : l.qty}</b>
              )}
            </li>
          )
        })}
      </ul>
      <dl className="facts full">
        {o.note && (
          <>
            <dt>Ghi chú</dt>
            <dd className="break-words">{o.note}</dd>
          </>
        )}
        <dt>Nhà cung cấp</dt>
        <dd>
          <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(supplier.id)}>
            {supplier.name}
          </Button>
        </dd>
        <dt>Ngày đặt</dt>
        <dd>{shortDate(o.date)}</dd>
        <dt>{o.got ? 'Ngày nhận' : 'Hẹn giao'}</dt>
        <dd>{shortDate(o.got ?? o.expected)}</dd>
        {missing(o) > 0 && (
          <>
            <dt>Đã đặt</dt>
            <dd>
              {total} món, {dong(totalOf(o.lines))}
            </dd>
            <dt>Đã nhận</dt>
            <dd>
              {total - missing(o)} món, {dong(totalOf(receivedLines(o)))}
            </dd>
          </>
        )}
      </dl>
      {item && o.status !== 'cancel' && (
        <div className="note">
          <div className="text-sm">
            {item.done
              ? `Đã trả ngày ${shortDate(item.date)}`
              : `Phải trả ${dong(item.amount)} ngày ${shortDate(item.date)}`}
          </div>
          <Button variant="link" size="sm" className="px-0" onClick={() => onOpen(item.id)}>
            Xem khoản chi
          </Button>
        </div>
      )}
      {missing(o) > 0 &&
        (owed ? (
          <div className="note">
            <div className="text-sm">
              {owed.done
                ? `Nhà cung cấp đã trả lại ${dong(owed.amount)} ngày ${shortDate(owed.date)}`
                : `Nhà cung cấp còn nợ ${dong(owed.amount)} vì giao thiếu ${missing(o)} món`}
            </div>
            <Button variant="link" size="sm" className="px-0" onClick={() => onOpen(owed.id)}>
              Xem khoản thu
            </Button>
          </div>
        ) : (
          !o.owedId &&
          lost > 0 && (
            <p className="mt-2 text-meta text-muted-foreground">Phần thiếu {dong(lost)} đã trừ khỏi khoản phải trả.</p>
          )
        ))}
      {wait && (
        <>
          <Separator className="my-6" />
          <Button variant="destructive" size="lg" onClick={onCancel}>
            Huỷ đơn nhập
          </Button>
        </>
      )}
    </Panel>
  )
}

export function SupplierPanel({
  supplier: x,
  book,
  onClose,
  onOpen,
  onEdit,
  onBuy,
}: {
  supplier: Supplier
  book: Book
  onClose: () => void
  onOpen: (id: string) => void
  onEdit: () => void
  onBuy: () => void
}) {
  const list = owing(book, x.id),
    credit = owedBy(book, x.id),
    orders = book.purchases.filter((o) => o.supplierId === x.id),
    paid = book.items.filter((t) => t.supplierId === x.id && t.done && t.kind === 'out')
  return (
    <Panel
      title={x.name}
      onClose={onClose}
      actions={
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          aria-label="Sửa nhà cung cấp"
          onClick={onEdit}
        >
          <PencilSimpleIcon size={18} />
        </Button>
      }
    >
      <div className="money mt-1 text-display">{dong(sum(list))}</div>
      <div className="mb-6 text-meta text-muted-foreground">còn phải trả</div>
      <Button size="lg" className="w-full" onClick={onBuy}>
        <DownloadSimpleIcon size={16} />
        Nhập hàng
      </Button>
      <dl className="facts full">
        <dt>Điện thoại</dt>
        <dd>{x.phone || 'Chưa có'}</dd>
        <dt>Thương hiệu, mặt hàng</dt>
        <dd>{x.supplies || 'Chưa ghi'}</dd>
        <dt>Thời hạn trả</dt>
        <dd>{x.terms ? `${x.terms} ngày` : 'Trả ngay'}</dd>
        <dt>Đã trả tới nay</dt>
        <dd className="money">{millions(sum(paid))}</dd>
      </dl>
      {list.length > 0 && (
        <>
          <div className="mt-6 mb-1 text-label">Khoản phải trả</div>
          <ul className="lines">
            {list.map((t) => (
              <li key={t.id}>
                <span>
                  <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(t.id)}>
                    {t.name}
                  </Button>
                  <small>Hẹn {shortDate(t.date)}</small>
                </span>
                <b className="money">{millions(t.amount)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {credit.length > 0 && (
        <>
          <div className="mt-6 mb-1 text-label">Nhà cung cấp còn nợ</div>
          <ul className="lines">
            {credit.map((t) => (
              <li key={t.id}>
                <span>
                  <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(t.id)}>
                    {t.name}
                  </Button>
                  <small>Hẹn {shortDate(t.date)}</small>
                </span>
                <b className="money">{millions(t.amount)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-6 mb-1 text-label">Đơn nhập</div>
      {orders.length ? (
        <ul className="lines">
          {orders.map((o) => (
            <li key={o.id}>
              <span>
                <Button variant="inline" size="inline" className="rowbtn" onClick={() => onOpen(o.id)}>
                  {o.code}
                </Button>
                <small>
                  {shortDate(o.date)},{' '}
                  {missing(o) ? `nhận ${countOf(receivedLines(o))} trên ${countOf(o.lines)}` : countOf(o.lines)} cái
                </small>
              </span>
              <PurchaseBadge o={o} />
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-meta text-muted-foreground">Chưa có đơn nhập nào.</span>
      )}
    </Panel>
  )
}

export function SupplierDialog({
  supplier,
  onClose,
  onSave,
}: {
  supplier?: Supplier
  onClose: () => void
  onSave: (s: Supplier) => void
}) {
  const [v, setV] = useState<Supplier>(
    supplier ?? { id: `n${Date.now()}`, name: '', phone: '', supplies: '', terms: 14 },
  )
  const [tried, setTried] = useState(false)
  const guard = useLeave(useChanged(v), onClose)
  const field = (id: 'name' | 'phone' | 'supplies', label: string, hint = '') => (
    <div className="field">
      <label className="text-sm font-medium" htmlFor={`n-${id}`}>
        {label}
      </label>
      <Input
        id={`n-${id}`}
        maxLength={80}
        autoComplete="off"
        placeholder={hint}
        value={v[id]}
        onChange={(e) => setV({ ...v, [id]: e.target.value })}
      />
      {id === 'name' && tried && !v.name.trim() && <span className="text-meta text-danger">Nhập tên nhà cung cấp</span>}
    </div>
  )
  return (
    <Dialog open onOpenChange={(o) => !o && guard.leave()}>
      <DialogContent className="sm:max-w-[480px]" aria-describedby={undefined}>
        <DialogTitle>{supplier ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp'}</DialogTitle>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (v.name.trim()) onSave({ ...v, name: v.name.trim() })
          }}
        >
          <div className="flex flex-col gap-4">
            {field('name', 'Tên')}
            {field('supplies', 'Thương hiệu, mặt hàng', 'Vunaro, Ozuvi')}
            <div className="two">
              {field('phone', 'Điện thoại')}
              <div className="field">
                <label className="text-sm font-medium" htmlFor="n-terms">
                  Thời hạn trả
                </label>
                <InputGroup>
                  <InputGroupInput
                    id="n-terms"
                    inputMode="numeric"
                    value={v.terms}
                    onChange={(e) => setV({ ...v, terms: Number(e.target.value.replace(/\D/g, '').slice(0, 3)) })}
                  />
                  <InputGroupAddon align="inline-end">ngày</InputGroupAddon>
                </InputGroup>
              </div>
            </div>
            <Actions guard={guard} label="Lưu" />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
