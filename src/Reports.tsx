import { useState } from 'react'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DayBars, salesByDay } from './Bars'
import { Thumb } from './Products'
import { type Book, dong, millions, offsetOf, shortDate, sum } from './data'
import { ChannelIcon } from './Channels'
import { measure as measureAll } from './channels'
import { CHANNELS, type Channel, type Order, type Product, isSale } from './shop'
import { PageHead, Row } from './views'
import { Button } from '@/components/ui/button'

/** Các khoản trả theo tháng. */
const MONTHLY = ['Lương', 'Mặt bằng & vận hành', 'Thuế & phí']
const percent = (n: number) => `${(n * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`

export function ReportsView({
  book,
  openId,
  onOpen,
}: {
  book: Book
  openId: string | null
  onOpen: (id: string) => void
}) {
  const [period, setPeriod] = useState('14')
  const [at, setAt] = useState<number | null>(null)
  const [only, setOnly] = useState('all')
  const [by, setBy] = useState('product')
  const n = Number(period),
    owner = new Map(book.products.flatMap((p) => p.variants.map((v) => [v.id, p] as const)))
  const measure = (list: Order[]) => measureAll(book, list)
  const within = (from: number, to: number) => (t: { date: string }) => {
    const ago = -offsetOf(t.date)
    return ago >= from && ago < to
  }
  const orders = book.orders.filter(within(0, n)),
    now = measure(orders),
    before = n <= 14 ? measure(book.orders.filter(within(n, 2 * n))) : null
  const days = salesByDay(book, n, only === 'all' ? undefined : (only as Channel)),
    day = days[at ?? n - 1]
  const change = (a: number, b?: number) =>
    b ? `${a >= b ? 'Tăng' : 'Giảm'} ${percent(Math.abs(a / b - 1))} so với ${n} ngày trước đó` : `Trong ${n} ngày qua`
  const channels = CHANNELS.map((name) => ({ name, ...measure(orders.filter((o) => o.channel === name)) }))
    .filter((c) => c.all)
    .sort((a, b) => b.revenue - a.revenue)
  const sold = new Map<Product, { qty: number; revenue: number; profit: number }>()
  for (const o of orders.filter(isSale))
    for (const l of o.lines) {
      const p = owner.get(l.variant)
      if (!p) continue
      const r = sold.get(p) ?? { qty: 0, revenue: 0, profit: 0 }
      sold.set(p, {
        qty: r.qty + l.qty,
        revenue: r.revenue + l.qty * l.price,
        profit: r.profit + l.qty * (l.price - p.cost),
      })
    }
  const top = [...sold].sort((a, b) => b[1].profit - a[1].profit).slice(0, 8)
  const brands = Object.entries(Object.groupBy([...sold], ([p]) => p.brand))
    .map(([name, list]) => {
      const add = (k: 'qty' | 'revenue' | 'profit') => list!.reduce((s, [, r]) => s + r[k], 0)
      return { name, qty: add('qty'), revenue: add('revenue'), profit: add('profit') }
    })
    .sort((a, b) => b.profit - a.profit)
  // Tiền nhập hàng không trừ ở đây vì đã nằm trong giá vốn của hàng bán ra; tiền hoàn cho khách đã trừ khỏi doanh thu.
  // Chi phí trả một lần mỗi tháng thì chia đều theo ngày, để kỳ ngắn không lãi hơn kỳ dài chỉ vì chưa tới ngày trả.
  const spend = book.items
    .filter((t) => t.kind === 'out' && t.done && t.category !== 'Nhập hàng' && !t.name.startsWith('Hoàn tiền'))
    .filter((t) => within(0, MONTHLY.includes(t.category) ? 30 : n)(t))
    .map((t) => (MONTHLY.includes(t.category) ? { ...t, amount: (t.amount * n) / 30 } : t))
  const costs = Object.entries(Object.groupBy(spend, (t) => t.category))
      .map(([name, list]) => ({ name, total: sum(list!) }))
      .sort((a, b) => b.total - a.total),
    running = sum(spend),
    result = now.profit - running
  const best = channels[0],
    lean = channels.filter((c) => c.revenue).sort((a, b) => b.profit / b.revenue - a.profit / a.revenue)[0]
  return (
    <>
      <div className="reporthead">
        <PageHead
          title={[
            [2, result >= 0 ? 'Lãi' : 'Lỗ'],
            [4, 'ước tính'],
            [1, millions(Math.abs(result))],
            [4, 'trong'],
            [3, `${n} ngày`],
          ]}
          note={
            best
              ? `${best.name} bán nhiều nhất, chiếm ${percent(best.revenue / now.revenue)} doanh thu. ${lean.name} giữ lại nhiều lãi nhất trên mỗi đồng bán ra, ${percent(lean.profit / lean.revenue)}.`
              : 'Chưa có đơn nào trong khoảng này.'
          }
        />
        <Segmented
          className="mb-6 w-fit"
          value={period}
          onValueChange={(v) => {
            setPeriod(v)
            setAt(null)
          }}
        >
          {['7', '14', '30'].map((d) => (
            <SegmentedItem key={d} value={d}>
              {d} ngày
            </SegmentedItem>
          ))}
        </Segmented>
      </div>
      <div className="stats">
        {(
          [
            ['Doanh thu', millions(now.revenue), change(now.revenue, before?.revenue)],
            [
              'Lãi sau phí kênh',
              millions(now.profit),
              now.revenue ? `${percent(now.profit / now.revenue)} doanh thu` : '',
            ],
            ['Đơn bán được', String(now.count), change(now.count, before?.count)],
            [
              'Giá trị mỗi đơn',
              dong(now.count ? Math.round(now.revenue / now.count / 1000) * 1000 : 0),
              'Trung bình, gồm cả đơn đội nhóm',
            ],
          ] as const
        ).map(([k, v, d]) => (
          <div key={k}>
            <div className="text-meta text-muted-foreground">{k}</div>
            <div className="money text-figure">{v}</div>
            <div className="delta">{d}</div>
          </div>
        ))}
      </div>
      <div className="report">
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Doanh thu theo ngày</h2>
            <Select value={only} onValueChange={setOnly}>
              <SelectTrigger variant={only === 'all' ? 'default' : 'soft'} aria-label="Kênh bán">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">Mọi kênh</SelectItem>
                <SelectSeparator />
                {CHANNELS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p>
            {at === null || at === n - 1 ? 'Hôm nay' : `Ngày ${shortDate(day.date)}`}{' '}
            <span className="money">{dong(day.total)}</span>, {day.count} đơn
          </p>
          <DayBars days={days} at={at} setAt={setAt} />
        </section>
        <div className="pair">
          <section>
            <h2>So sánh kênh bán</h2>
            <Table className="mt-2">
              <TableHeader>
                <TableRow>
                  <TableHead>Kênh</TableHead>
                  <TableHead className="text-right">Đơn</TableHead>
                  <TableHead className="wide text-right">Hoàn, huỷ</TableHead>
                  <TableHead className="wide text-right">Phí kênh</TableHead>
                  <TableHead className="text-right">Doanh thu</TableHead>
                  <TableHead className="text-right">Lãi sau phí</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {channels.map((c) => (
                  <TableRow key={c.name}>
                    <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                      <span className="flex items-center gap-2 pb-1.5">
                        <ChannelIcon c={c.name} />
                        {c.name}
                      </span>
                      <span className="meter">
                        <i style={{ width: `${(c.revenue / channels[0].revenue) * 100}%` }} />
                      </span>
                    </TableHead>
                    <TableCell className="num text-right">{c.count}</TableCell>
                    <TableCell className="wide num text-right">
                      <span className="text-muted-foreground">{percent(c.failed)}</span>
                    </TableCell>
                    <TableCell className="wide money text-right">
                      <span className="text-muted-foreground">{c.fee ? `−${millions(c.fee)}` : '-'}</span>
                    </TableCell>
                    <TableCell className="money text-right">{millions(c.revenue)}</TableCell>
                    <TableCell className="text-right">
                      <span className="money font-semibold">{millions(c.profit)}</span>
                      <div className="text-meta text-muted-foreground">
                        {percent(c.revenue ? c.profit / c.revenue : 0)}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
          <section>
            <h2>Kết quả kinh doanh</h2>
            <dl className="result">
              <dt>Doanh thu</dt>
              <dd className="money">{millions(now.revenue)}</dd>
              <dt>
                Giá vốn hàng bán<small>Theo giá vốn hiện tại</small>
              </dt>
              <dd className="money">−{millions(now.cost)}</dd>
              <dt className="total">Lãi gộp</dt>
              <dd className="total money">{millions(now.revenue - now.cost)}</dd>
              <dt>
                Phí kênh bán<small>Ước tính theo phí đặt ở từng kênh</small>
              </dt>
              <dd className="money">−{millions(now.fee)}</dd>
              {costs.map((c) => [
                <dt key={c.name}>
                  {c.name}
                  {n < 30 && MONTHLY.includes(c.name) && <small>{n} ngày của chi phí 30 ngày qua</small>}
                </dt>,
                <dd key={`${c.name}-n`} className="money">
                  −{millions(c.total)}
                </dd>,
              ])}
              <dt className="total">{result >= 0 ? 'Lãi ước tính' : 'Lỗ ước tính'}</dt>
              <dd className="total money">
                {result < 0 && '−'}
                {millions(Math.abs(result))}
              </dd>
            </dl>
          </section>
        </div>
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Bán gì có lãi</h2>
            <Segmented className="w-fit" value={by} onValueChange={setBy}>
              <SegmentedItem value="product">Sản phẩm</SegmentedItem>
              <SegmentedItem value="brand">Brand</SegmentedItem>
            </Segmented>
          </div>
          <Table className="mt-2">
            <TableHeader>
              <TableRow>
                <TableHead>{by === 'brand' ? 'Brand' : 'Sản phẩm'}</TableHead>
                <TableHead className="text-right">Đã bán</TableHead>
                <TableHead className="wide text-right">Doanh thu</TableHead>
                <TableHead className="wide text-right">Tỉ lệ lãi</TableHead>
                <TableHead className="text-right">Lãi gộp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {by === 'brand'
                ? brands.map((r) => (
                    <TableRow key={r.name}>
                      <TableHead scope="row" className="h-auto py-3">
                        {r.name}
                      </TableHead>
                      <TableCell className="num text-right">{r.qty}</TableCell>
                      <TableCell className="wide money text-right">{millions(r.revenue)}</TableCell>
                      <TableCell className="wide num text-right">
                        <span className="text-muted-foreground">{percent(r.revenue ? r.profit / r.revenue : 0)}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="money font-semibold">{millions(r.profit)}</span>
                      </TableCell>
                    </TableRow>
                  ))
                : top.map(([p, r]) => (
                    <Row key={p.id} t={p} openId={openId} onOpen={onOpen}>
                      <TableHead scope="row" className="h-auto py-3 whitespace-normal">
                        <span className="withthumb">
                          <Thumb p={p} />
                          <Button variant="inline" size="inline" className="rowbtn">
                            {p.name}
                          </Button>
                        </span>
                      </TableHead>
                      <TableCell className="num text-right">{r.qty}</TableCell>
                      <TableCell className="wide money text-right">{millions(r.revenue)}</TableCell>
                      <TableCell className="wide num text-right">
                        <span className="text-muted-foreground">{percent(r.revenue ? r.profit / r.revenue : 0)}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="money font-semibold">{millions(r.profit)}</span>
                      </TableCell>
                    </Row>
                  ))}
            </TableBody>
          </Table>
        </section>
      </div>
    </>
  )
}
