import { useState } from 'react'
import { BankIcon, MoneyIcon, WalletIcon } from '@phosphor-icons/react'
import { Cell, ListEmpty, ListFilter, ListGroup, ScreenHead } from '@/components/mobile'
import {
  type Book,
  type Item,
  type Kind,
  type Source,
  CATEGORIES,
  byDate,
  dayLabel,
  dong,
  net,
  offsetOf,
  sum,
} from '../data'
import { SOURCE, type Split, sourceText, sourcesOf } from '../source'
import { Money, SignedMoney, PERIOD_CHIPS, Weighted } from '../views'

const KINDS = { all: 'Tất cả', in: 'Thu', out: 'Chi' }
type Pick = keyof typeof KINDS

/** Nhiều nguồn thì dùng một icon ví chung. */
const SourceNote = ({ split }: { split?: Split }) => {
  const Icon = split?.cash && split.bank ? WalletIcon : split?.cash ? MoneyIcon : BankIcon
  return (
    <span className="m-cell-note">
      {split && <Icon size={16} aria-hidden="true" />}
      {sourceText(split)}
    </span>
  )
}

export function LedgerList({ book, onOpen }: { book: Book; onOpen: (id: string) => void }) {
  const [kind, setKind] = useState<Pick>('all')
  const [category, setCategory] = useState('all')
  const [period, setPeriod] = useState('all')
  const [source, setSource] = useState('all')
  const sources = sourcesOf(book)
  /** giao dịch khớp bảng lọc, để đếm cho thẻ Thu và Chi */ const base = book.items.filter(
    (t) =>
      t.done &&
      (category === 'all' || t.category === category) &&
      (period === 'all' || offsetOf(t.date) > -Number(period)) &&
      (source === 'all' || !!sources(t)?.[source as Source]),
  )
  const of = (k: Pick) => base.filter((t) => k === 'all' || t.kind === k)
  const list = of(kind).sort((a, b) => byDate(b, a))
  const days = Object.entries(Object.groupBy(list, (t) => t.date)) as [string, Item[]][]
  const total = (k: Kind) => dong(sum(base.filter((t) => t.kind === k)))
  const pickKind = (v: string) => {
    setKind(v as Pick)
    // Danh mục đang lọc thuộc loại kia thì bỏ, không thì danh sách luôn trống.
    if (v !== 'all' && !CATEGORIES[v as Kind].includes(category)) setCategory('all')
  }
  const filtered = kind !== 'all' || category !== 'all' || period !== 'all' || source !== 'all'
  return (
    <>
      <ScreenHead
        title={
          <Weighted
            parts={[
              [1, String(list.length)],
              [3, 'giao dịch'],
              [4, filtered ? 'khớp bộ lọc' : 'đã ghi sổ'],
            ]}
          />
        }
      />
      <ListFilter
        title="Lọc giao dịch"
        result={`${list.length} giao dịch`}
        main={{
          label: 'Loại giao dịch',
          items: Object.entries(KINDS).map(([id, label]) => ({ id, label, count: of(id as Pick).length })),
          value: kind,
          onChange: pickKind,
        }}
        more={[
          {
            label: 'Loại',
            items: Object.entries(KINDS).map(([id, label]) => ({ id, label })),
            value: kind,
            onChange: pickKind,
          },
          {
            label: 'Khoảng ngày',
            items: PERIOD_CHIPS,
            value: period,
            onChange: setPeriod,
          },
          {
            label: 'Nguồn tiền',
            items: [
              { id: 'all', label: 'Mọi nguồn' },
              { id: 'cash', label: SOURCE.cash },
              { id: 'bank', label: SOURCE.bank },
            ],
            value: source,
            onChange: setSource,
          },
          {
            label: 'Danh mục',
            items: [
              { id: 'all', label: 'Mọi danh mục' },
              ...(kind === 'all' ? [...CATEGORIES.in, ...CATEGORIES.out] : CATEGORIES[kind]).map((c) => ({
                id: c,
                label: c,
              })),
            ],
            value: category,
            onChange: setCategory,
          },
        ]}
      />
      {base.length > 0 && (
        <dl className="m-totals">
          <div>
            <dt>Chênh lệch</dt>
            <dd>
              <SignedMoney n={net(base)} />
            </dd>
          </div>
          <div>
            <dt>Thu</dt>
            <dd data-kind="in">+{total('in')}</dd>
          </div>
          <div>
            <dt>Chi</dt>
            <dd data-kind="out">−{total('out')}</dd>
          </div>
        </dl>
      )}
      {days.map(([date, items]) => (
        <ListGroup
          key={date}
          title={dayLabel(date)}
          end={
            <span className="m-group-sum">
              <SignedMoney n={net(items)} />
            </span>
          }
        >
          {items.map((t) => (
            <Cell
              key={t.id}
              title={t.name}
              value={<Money t={t} />}
              note={<span>{t.category}</span>}
              noteEnd={<SourceNote split={sources(t)} />}
              onPress={() => onOpen(t.id)}
            />
          ))}
        </ListGroup>
      ))}
      {!list.length && (
        <ListEmpty
          text="Không có giao dịch nào khớp bộ lọc."
          onClear={() => {
            setKind('all')
            setCategory('all')
            setPeriod('all')
            setSource('all')
          }}
        />
      )}
    </>
  )
}
