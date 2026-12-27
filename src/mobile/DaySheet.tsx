import { useState } from 'react'
import { CheckIcon } from '@phosphor-icons/react'
import { vi } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Cell, ListGroup, Sheet } from '@/components/mobile'
import {
  type Book,
  type Item,
  type Move,
  DAYS,
  dayAt,
  forecast,
  millions,
  moveItem,
  offsetOf,
  shortDate,
  slotOf,
} from '../data'
import { Money } from '../views'

const toDate = (value: string) => new Date(`${value}T12:00:00`)
const toDay = (d: Date) => {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

/** Các khoản của một ngày trên biểu đồ dự báo. Chọn khoản, chọn ngày mới, thấy mức thấp nhất đổi ra sao rồi mới dời. */
export function DaySheet({
  book,
  items,
  onClose,
  onOpen,
  onMove,
}: {
  book: Book
  items: Item[]
  onClose: () => void
  onOpen: (id: string) => void
  onMove: (m: Move) => void
}) {
  const [id, setId] = useState(items[0]?.id),
    item = items.find((t) => t.id === id) ?? items[0],
    [to, setTo] = useState<number | null>(null)
  if (!item) return null
  const from = slotOf(item),
    moved = to !== null && to !== from,
    low = (b: Book) => millions(Math.min(...forecast(b)))
  const now = low(book),
    then = moved ? low(moveItem(book, { id: item.id, offset: to })) : now
  return (
    <Sheet title={from ? `Ngày ${shortDate(dayAt(from))}` : 'Hôm nay'} onClose={onClose}>
      <ListGroup>
        {items.map((t) => (
          <Cell
            key={t.id}
            media={
              items.length > 1 ? (
                <span className="m-tick">
                  <CheckIcon size={14} weight="bold" />
                </span>
              ) : undefined
            }
            title={t.name}
            value={<Money t={t} />}
            note={<span>{t.category}</span>}
            picked={items.length > 1 ? t.id === item.id : undefined}
            onPress={
              items.length > 1
                ? () => {
                    setId(t.id)
                    setTo(null)
                  }
                : undefined
            }
          />
        ))}
      </ListGroup>
      <h3 className="mt-4 text-sm font-medium">Dời sang ngày</h3>
      <Calendar
        key={item.id}
        mode="single"
        required
        locale={vi}
        selected={toDate(dayAt(to ?? from))}
        defaultMonth={toDate(dayAt(from))}
        onSelect={(d) => setTo(offsetOf(toDay(d)))}
        disabled={{ before: toDate(dayAt(0)), after: toDate(dayAt(DAYS)) }}
        className="mx-auto bg-transparent p-0 [--cell-size:min(--spacing(11),calc((100vw-2rem)/7))]"
      />
      <p className="text-sm text-muted-foreground" role="status">
        {!moved
          ? `Mức quỹ thấp nhất đang là ${now}.`
          : now === then
            ? `Mức quỹ thấp nhất vẫn là ${now}.`
            : `Mức quỹ thấp nhất đổi từ ${now} thành ${then}.`}
      </p>
      <div data-actions="" className="flex gap-3">
        <Button
          variant="secondary"
          onClick={() => {
            onClose()
            onOpen(item.id)
          }}
        >
          Xem khoản
        </Button>
        <Button disabled={!moved} onClick={() => moved && onMove({ id: item.id, offset: to })}>
          {moved ? `Dời sang ${shortDate(dayAt(to))}` : 'Dời ngày'}
        </Button>
      </div>
    </Sheet>
  )
}
