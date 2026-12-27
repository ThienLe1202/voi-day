import { useState } from 'react'
import { CheckIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ActionBar, Cell, ListEmpty, ListFilter, ListGroup, ScreenHead } from '@/components/mobile'
import { ChannelIcon } from '../Channels'
import {
  type OrdersProps,
  type OrderTab,
  PAGE,
  OFF,
  StatusBadge,
  TABS,
  inOff,
  summary,
  tabName,
  useOrderList,
} from '../Orders'
import { Thumb } from '../Products'
import { dong, offsetOf, shortDate } from '../data'
import { CHANNELS, type Order, findVariant, totalOf } from '../shop'
import { PERIOD_CHIPS, Weighted } from '../views'

const dayName = (date: string) => ({ 0: 'Hôm nay', [-1]: 'Hôm qua' })[offsetOf(date)] ?? `Ngày ${shortDate(date)}`
/** Thẻ nào chỉ chứa một trạng thái thì dòng không cần nhắc lại trạng thái đó. */
const MIXED: OrderTab[] = ['all', 'short', 'late', 'off']

export function OrderList(props: OrdersProps) {
  const { book, tab, setTab, channel, setChannel, onOpen, onAdvance } = props
  const {
    period,
    setPeriod,
    setPicked,
    shown,
    setShown,
    short,
    late,
    inTab,
    list,
    rows,
    next,
    usable,
    chosen,
    free,
    reset,
    waiting,
    filtered,
  } = useOrderList(props)
  const [choosing, setChoosing] = useState(false)
  const picking = choosing && !!next && free.length > 0
  const stopPicking = () => {
    setChoosing(false)
    setPicked([])
  }
  const clear = () => {
    setPeriod('all')
    setChannel('all')
    if (inOff(tab)) setTab('off')
    reset()
  }
  const days = new Map<string, Order[]>()
  for (const o of rows) days.set(o.date, [...(days.get(o.date) ?? []), o])
  const every = chosen.length === free.length

  const row = (o: Order) => {
    const s = summary(book, o),
      first = findVariant(book, o.lines[0].variant),
      on = chosen.includes(o.id),
      thumb = <Thumb p={first.product} color={first.variant.name} />
    return (
      <Cell
        key={o.id}
        media={
          picking ? (
            <>
              <span className="m-tick">
                <CheckIcon size={14} weight="bold" />
              </span>
              {thumb}
            </>
          ) : (
            thumb
          )
        }
        title={o.customer}
        value={dong(totalOf(o.lines))}
        note={
          <span>
            {s.text}
            {s.more && ` ${s.more.startsWith('và') ? s.more : `(${s.more})`}`}
          </span>
        }
        foot={
          <>
            <ChannelIcon c={o.channel} size={14} />
            {o.code}
          </>
        }
        badges={
          <>
            {late.has(o.id) && <Badge variant="danger">Trễ {late.get(o.id)} ngày</Badge>}
            {short.has(o.id) && tab !== 'short' && <Badge variant="danger">Thiếu hàng</Badge>}
            {MIXED.includes(tab) && <StatusBadge status={o.status} />}
          </>
        }
        picked={picking ? on : undefined}
        disabled={picking && !usable(o)}
        onPress={() =>
          picking ? setPicked(on ? chosen.filter((id) => id !== o.id) : [...chosen, o.id]) : onOpen(o.id)
        }
      />
    )
  }

  return (
    <>
      <ScreenHead
        title={
          picking ? (
            `Đã chọn ${chosen.length} đơn`
          ) : waiting ? (
            <Weighted
              parts={[
                [1, String(waiting)],
                [3, 'đơn'],
                [4, 'cần'],
                [2, 'xử lý'],
              ]}
            />
          ) : (
            'Không còn đơn chờ xử lý'
          )
        }
        end={
          picking ? (
            <button type="button" className="m-text" onClick={() => setPicked(every ? [] : free.map((o) => o.id))}>
              {every ? 'Bỏ chọn' : 'Chọn tất cả'}
            </button>
          ) : undefined
        }
      />
      <ListFilter
        title="Lọc đơn hàng"
        result={`${list.length} đơn`}
        main={{
          label: 'Trạng thái đơn',
          items: TABS.map((t) => ({ id: t, label: tabName(t), count: inTab(t).length })),
          value: inOff(tab) ? 'off' : tab,
          onChange: (t) => {
            setTab(t as OrderTab)
            stopPicking()
            setShown(PAGE)
          },
        }}
        more={[
          ...(inOff(tab)
            ? [
                {
                  label: 'Loại hoàn, huỷ',
                  items: OFF.map((t) => ({
                    id: t === 'off' ? 'all' : t,
                    label: t === 'off' ? 'Mọi loại' : tabName(t),
                  })),
                  value: tab === 'off' ? 'all' : tab,
                  onChange: (v: string) => {
                    setTab(v === 'all' ? 'off' : (v as OrderTab))
                    reset()
                  },
                },
              ]
            : []),
          {
            label: 'Ngày đặt',
            items: PERIOD_CHIPS,
            value: period,
            onChange: (v) => {
              setPeriod(v)
              reset()
            },
          },
          {
            label: 'Kênh bán',
            items: [{ id: 'all', label: 'Mọi kênh' }, ...CHANNELS.map((c) => ({ id: c, label: c }))],
            value: channel,
            onChange: (v) => {
              setChannel(v)
              reset()
            },
          },
        ]}
      />
      {[...days].map(([date, orders], i) => (
        <ListGroup
          key={date}
          title={dayName(date)}
          end={
            i === 0 &&
            !picking &&
            next &&
            free.length > 0 && (
              <button type="button" className="m-text" onClick={() => setChoosing(true)}>
                Chọn
              </button>
            )
          }
        >
          {orders.map(row)}
        </ListGroup>
      ))}
      {!rows.length && (
        <ListEmpty
          text={
            filtered
              ? 'Không có đơn nào khớp bộ lọc.'
              : tab === 'short'
                ? 'Không có đơn nào thiếu hàng.'
                : 'Chưa có đơn nào ở bước này.'
          }
          onClear={filtered ? clear : undefined}
        />
      )}
      {list.length > shown && (
        <Button variant="secondary" size="lg" className="mt-4 h-12 w-full" onClick={() => setShown(shown + PAGE)}>
          Xem thêm {Math.min(PAGE, list.length - shown)}, còn {list.length - shown} đơn
        </Button>
      )}
      {picking && (
        <ActionBar fixed>
          <Button variant="secondary" onClick={stopPicking}>
            Huỷ
          </Button>
          <Button
            disabled={!chosen.length}
            onClick={() => {
              onAdvance(chosen, next.to)
              stopPicking()
            }}
          >
            {next.label}
          </Button>
        </ActionBar>
      )}
    </>
  )
}
