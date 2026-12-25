import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Cell, ListEmpty, ListFilter, ListGroup, ScreenHead } from '@/components/mobile'
import { Kind, PAGE, SEGMENTS, type Segment, fits } from '../Customers'
import { type Book, dong, millions, offsetOf, shortDate } from '../data'
import { type CustomerStat, customerStats } from '../shop'
import { PERIOD_CHIPS, Weighted } from '../views'

const DEBTS = { all: 'Mọi khách', owe: 'Còn phải trả', late: 'Quá hẹn trả' }
const lastBuy = (s: CustomerStat) =>
  !s.last ? 'Chưa mua' : `${s.count} đơn, gần nhất ${offsetOf(s.last) ? shortDate(s.last) : 'hôm nay'}`

export function CustomerList({ book, onOpen }: { book: Book; onOpen: (id: string) => void }) {
  const [segment, setSegment] = useState<Segment>('all')
  const [debt, setDebt] = useState('all')
  const [period, setPeriod] = useState('all')
  const [shown, setShown] = useState(PAGE)
  const all = customerStats(book),
    buyers = all.filter((s) => s.count)
  /** khách khớp bảng lọc, để đếm cho từng thẻ nhóm khách */ const base = all.filter(
    (s) =>
      (debt === 'all' || (debt === 'owe' ? s.debt > 0 : s.late > 0)) &&
      (period === 'all' || (!!s.last && offsetOf(s.last) > -Number(period))),
  )
  const list = base.filter((s) => fits(s, segment)),
    owed = list.reduce((n, s) => n + s.debt, 0)
  const set = (put: (v: string) => void) => (v: string) => {
    put(v)
    setShown(PAGE)
  }
  return (
    <>
      <ScreenHead
        title={
          <Weighted
            parts={[
              [1, String(buyers.filter((s) => s.count > 1).length)],
              [4, 'trên'],
              [3, `${buyers.length} khách`],
              [4, 'đã'],
              [2, 'quay lại mua'],
            ]}
          />
        }
      />
      <ListFilter
        title="Lọc khách hàng"
        result={`${list.length} khách`}
        main={{
          label: 'Nhóm khách',
          items: Object.entries(SEGMENTS).map(([id, label]) => ({
            id,
            label: id === 'all' ? 'Tất cả' : label,
            count: base.filter((s) => fits(s, id as Segment)).length,
          })),
          value: segment,
          onChange: set((v) => setSegment(v as Segment)),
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
          {list.slice(0, shown).map((s) => (
            <Cell
              key={s.customer.id}
              title={s.customer.name}
              value={dong(s.spent)}
              note={<span>{s.customer.place || 'Chưa có địa chỉ'}</span>}
              foot={lastBuy(s)}
              badges={
                <>
                  {s.late > 0 && <Badge variant="danger">Quá hẹn trả</Badge>}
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
      {list.length > shown && (
        <Button variant="secondary" size="lg" className="mt-4 h-12 w-full" onClick={() => setShown(shown + PAGE)}>
          Xem thêm {Math.min(PAGE, list.length - shown)} khách
        </Button>
      )}
    </>
  )
}
