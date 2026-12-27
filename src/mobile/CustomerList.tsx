import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Pager, pageOf } from '../Pager'
import { Cell, ListEmpty, ListFilter, ListGroup, ScreenHead } from '@/components/mobile'
import { Kind, SEGMENTS, type Segment, customerTitle, fits } from '../Customers'
import { type Book, dong, millions, offsetOf, shortDate } from '../data'
import { type CustomerStat, customerStats } from '../shop'
import { PERIOD_CHIPS, Weighted } from '../views'

const DEBTS = { all: 'Mọi khách', owe: 'Còn phải trả' }
/** Thẻ lọc trên điện thoại: thêm Quá hẹn trả ngay sau Tất cả, để không phải mở bảng lọc mới thấy. */
type Pick = Segment | 'late'
const inPick = (s: CustomerStat, g: Pick) => (g === 'late' ? s.late > 0 : fits(s, g))
const lastBuy = (s: CustomerStat) =>
  !s.last ? 'Chưa mua' : `${s.count} đơn, gần nhất ${offsetOf(s.last) ? shortDate(s.last) : 'hôm nay'}`

export function CustomerList({ book, onOpen }: { book: Book; onOpen: (id: string) => void }) {
  const [segment, setSegment] = useState<Pick>('all')
  const [debt, setDebt] = useState('all')
  const [period, setPeriod] = useState('all')
  const [page, setPage] = useState(0)
  const all = customerStats(book)
  /** khách khớp bảng lọc, để đếm cho từng thẻ nhóm khách */ const base = all.filter(
    (s) => (debt === 'all' || s.debt > 0) && (period === 'all' || (!!s.last && offsetOf(s.last) > -Number(period))),
  )
  const list = base.filter((s) => inPick(s, segment)),
    owed = list.reduce((n, s) => n + s.debt, 0)
  const set = (put: (v: string) => void) => (v: string) => {
    put(v)
    setPage(0)
  }
  return (
    <>
      <ScreenHead title={<Weighted parts={customerTitle(all)} />} />
      <ListFilter
        title="Lọc khách hàng"
        result={`${list.length} khách`}
        main={{
          label: 'Nhóm khách',
          items: [
            ['all', 'Tất cả'],
            ...(segment === 'late' || all.some((s) => s.late) ? [['late', 'Quá hẹn trả']] : []),
            ...Object.entries(SEGMENTS).filter(([id]) => id !== 'all'),
          ].map(([id, label]) => ({ id, label, count: base.filter((s) => inPick(s, id as Pick)).length })),
          value: segment,
          onChange: set((v) => setSegment(v as Pick)),
        }}
        more={[
          {
            label: 'Công nợ',
            items: Object.entries(DEBTS).map(([id, label]) => ({ id, label })),
            value: debt,
            onChange: set(setDebt),
          },
          {
            label: 'Mua gần nhất',
            items: PERIOD_CHIPS,
            value: period,
            onChange: set(setPeriod),
          },
        ]}
      />
      {list.length ? (
        <ListGroup title={owed ? `${list.length} khách, còn phải trả ${millions(owed)}` : `${list.length} khách`}>
          {pageOf(list, page).map((s) => (
            <Cell
              key={s.customer.id}
              title={s.customer.name}
              value={dong(s.spent)}
              note={<span>{s.customer.place || 'Chưa có địa chỉ'}</span>}
              foot={lastBuy(s)}
              badges={
                <>
                  {s.late > 0 && segment !== 'late' && <Badge variant="danger">Quá hẹn trả</Badge>}
                  <Kind s={s} />
                </>
              }
              onPress={() => onOpen(s.customer.id)}
            />
          ))}
        </ListGroup>
      ) : (
        <ListEmpty
          text="Không có khách nào khớp bộ lọc."
          onClear={() => {
            setSegment('all')
            setDebt('all')
            setPeriod('all')
          }}
        />
      )}
      <Pager page={page} total={list.length} unit="khách" onPage={setPage} />
    </>
  )
}
