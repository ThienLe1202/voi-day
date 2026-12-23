import { type Book, dayAt, dong, shortDate } from './data'
import { type Channel, isSale, totalOf } from './shop'

export type Day = { date: string; count: number; total: number }
/** Doanh thu theo ngày đặt, bỏ đơn huỷ và đơn hoàn. Phần tử cuối là hôm nay. */
export function salesByDay(b: Book, n: number, channel?: Channel): Day[] {
  const days = Array.from({ length: n }, (_, i): Day => ({ date: dayAt(i - n + 1), count: 0, total: 0 })),
    at = new Map(days.map((d) => [d.date, d]))
  for (const o of b.orders) {
    const d = isSale(o) && (!channel || o.channel === channel) && at.get(o.date)
    if (d) {
      d.count++
      d.total += totalOf(o.lines)
    }
  }
  return days
}

/** Một cột mỗi ngày; cột đang xem đậm màu, mặc định là hôm nay. `still` là bản thu nhỏ chỉ để nhìn. */
export function DayBars({
  days,
  at,
  setAt,
  still,
  top = 0,
}: {
  days: Day[]
  at: number | null
  setAt: (i: number | null) => void
  still?: boolean
  /** mốc cao nhất dùng chung khi đặt nhiều biểu đồ cạnh nhau */ top?: number
}) {
  const last = days.length - 1,
    max = Math.max(...days.map((d) => d.total), top, 1),
    gap = days.length > 20 ? 5 : days.length > 7 ? 3 : 1
  if (still)
    return (
      <div className="sales mini-sales" aria-hidden="true">
        {days.map((d, i) => (
          <div key={d.date} title={`${shortDate(d.date)}: ${dong(d.total)}`} data-on={i === last ? '' : undefined}>
            <i style={{ height: `${Math.max(d.total ? 3 : 0, (d.total / max) * 100)}%` }} />
          </div>
        ))}
      </div>
    )
  return (
    <div
      className="sales"
      tabIndex={0}
      role="group"
      aria-label="Doanh thu từng ngày, dùng phím mũi tên để xem"
      onPointerLeave={() => setAt(null)}
      onBlur={() => setAt(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          setAt(Math.max(0, Math.min(last, (at ?? last) + (e.key === 'ArrowLeft' ? -1 : 1))))
        }
      }}
    >
      {days.map((d, i) => (
        <div key={d.date} onPointerEnter={() => setAt(i)} data-on={(at ?? last) === i ? '' : undefined}>
          <div>
            <i style={{ height: `${Math.max(d.total ? 2 : 0, (d.total / max) * 100)}%` }} />
          </div>
          <span>{(last - i) % gap === 0 ? shortDate(d.date) : ''}</span>
        </div>
      ))}
    </div>
  )
}
