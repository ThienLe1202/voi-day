import { Badge } from '@/components/ui/badge'
import { Cell, ListEmpty, ListFilter, ListGroup, ScreenHead } from '@/components/mobile'
import { type LostActions, LostList } from '../Lost'
import { COLOR, FILTERS, Thumb, useProductList } from '../Products'
import { type Book, dong, millions } from '../data'
import { GROUPS } from '../shop'
import { Weighted } from '../views'

export function ProductList({ book, onOpen, lost }: { book: Book; onOpen: (id: string) => void; lost: LostActions }) {
  const { group, setGroup, brand, setBrand, state, setState, rows, list, out, low } = useProductList(book)
  /** các sản phẩm khớp nhóm và brand, để đếm cho từng thẻ tình trạng */ const base = rows.filter(
    ({ p }) => (group === 'all' || p.group === group) && (brand === 'all' || p.brand === brand),
  )
  const options = (first: string, names: readonly string[]) => [
    { id: 'all', label: first },
    ...names.map((n) => ({ id: n, label: n })),
  ]
  return (
    <>
      <ScreenHead
        title={
          out + low ? (
            <Weighted
              parts={[
                [1, String(out + low)],
                [3, 'phân loại'],
                [4, 'cần'],
                [2, 'nhập'],
              ]}
            />
          ) : (
            'Kho đang đủ hàng'
          )
        }
      />
      <ListFilter
        title="Lọc sản phẩm"
        result={`${list.length} sản phẩm`}
        main={{
          label: 'Tình trạng',
          items: FILTERS.map(([id, label]) => ({
            id,
            label: id === 'all' ? 'Tất cả' : label,
            count: id === 'all' ? base.length : base.filter((r) => r.h.state === id).length,
          })),
          value: state,
          onChange: setState,
        }}
        more={[
          { label: 'Nhóm hàng', items: options('Mọi nhóm', GROUPS), value: group, onChange: setGroup },
          {
            label: 'Thương hiệu',
            items: options('Mọi thương hiệu', [...new Set(book.products.map((p) => p.brand))].sort()),
            value: brand,
            onChange: setBrand,
          },
        ]}
      />
      {state === 'all' && group === 'all' && brand === 'all' && <LostList {...lost} book={book} />}
      {list.length ? (
        <ListGroup
          title={`Tồn ${list.reduce((n, r) => n + r.t.on, 0).toLocaleString('vi-VN')} món, giá vốn ${millions(list.reduce((n, r) => n + r.t.on * r.p.cost, 0))}`}
        >
          {list.map(({ p, t, h }) => (
            <Cell
              key={p.id}
              media={<Thumb p={p} />}
              title={p.name}
              note={
                <span>
                  Bán được {t.free}, {p.variants.length} phân loại
                </span>
              }
              foot={<span className="money">{dong(p.price)}</span>}
              noteEnd={h.state !== 'ok' && <Badge variant={COLOR[h.state]}>{h.text}</Badge>}
              badges={
                <span className="m-stock">
                  <b>{t.on}</b> tồn
                </span>
              }
              onPress={() => onOpen(p.id)}
            />
          ))}
        </ListGroup>
      ) : (
        <ListEmpty
          text="Không có sản phẩm nào khớp bộ lọc."
          onClear={() => {
            setGroup('all')
            setBrand('all')
            setState('all')
          }}
        />
      )}
    </>
  )
}
