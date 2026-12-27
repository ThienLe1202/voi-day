import { useEffect, useRef, useState } from 'react'
import { useApp } from '@/components/mobile'
import { DaySheet } from './mobile/DaySheet'
import {
  type Book,
  type Move,
  DAYS,
  SAFE,
  dayAt,
  forecast,
  inForecast,
  lowestDay,
  millions,
  moveItem,
  shortDate,
  slotOf,
  sum,
} from './data'

/** Bề rộng ô chú thích, khớp với .tip trong styles.css, để ô không tràn khỏi màn hẹp. */
const TIP = 210

/** Số tiền của một ngày kèm dấu vào, ra. Không có khoản nào thì không ghi dấu. */
const signed = (n: number, mark: string) => (n ? `${mark}${millions(n)}` : millions(0))

type Props = {
  book: Book
  preview: Move | null
  onPreview: (m: Move | null) => void
  onMove: (m: Move) => void
  onOpen: (id: string) => void
}

export function Chart({ book, preview, onPreview, onMove, onOpen }: Props) {
  const ref = useRef<SVGSVGElement>(null)
  const [W, setW] = useState(0)
  const drag = useRef<{ id: string; x: number; from: number; to: number } | null>(null)
  const [day, setDay] = useState<number | null>(null)
  /** điện thoại: ngày đang mở trong bảng dời ngày */ const app = useApp(),
    [opened, setOpened] = useState<number | null>(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current!)
    return () => ro.disconnect()
  }, [])

  const small = W < 560,
    H = small ? 300 : 350
  const L = small ? 30 : 38,
    R = 10,
    top = 30,
    mid = H * 0.63,
    base = H * 0.82
  const saved = forecast(book),
    next = preview && forecast(moveItem(book, preview)),
    curve = next ?? saved
  const all = [...saved, ...curve, SAFE * 1.5],
    max = Math.max(...all),
    min = Math.min(0, ...all)
  const bw = Math.max(0, (W - L - R) / (DAYS + 1))
  const X = (o: number) => L + bw * o
  const Y = (v: number) => mid - ((v - min) / (max - min)) * (mid - top)
  const step = (a: number[]) => a.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(v)}L${X(i + 1)} ${Y(v)}`).join('')
  const low = lowestDay(curve),
    danger = curve[low] < SAFE,
    lx = X(low) + bw / 2,
    flip = lx > W * 0.6,
    // Màn hẹp: nhãn dài hơn chỗ trống bên phải thì dồn sát mép phải, để không bị cắt chữ.
    tight = !flip && lx + 160 > W
  const gap = max > 9e7 ? 4e7 : 2e7
  const ticks = Array.from({ length: Math.floor(max / gap) + 1 }, (_, i) => i * gap)

  const items = inForecast(book.items),
    biggest = Math.max(1, ...items.map((t) => t.amount))
  const dayOf = (t: Book['items'][number]) => (preview?.id === t.id ? preview.offset : slotOf(t))
  const used: Record<string, number> = {}
  const bars = items.map((t) => {
    const at = dayOf(t),
      key = t.kind + at,
      room = t.kind === 'in' ? base - mid - 14 : H - base - 22
    const h = Math.max(5, room * Math.sqrt(t.amount / biggest) * 0.9),
      before = used[key] ?? 0
    used[key] = before + h + 1
    return { t, at, h, y: t.kind === 'in' ? base - before - h : base + before }
  })

  const today = day === null ? [] : items.filter((t) => dayOf(t) === day)
  const point = (clientX: number) => {
    const x = clientX - ref.current!.getBoundingClientRect().left
    setDay(x < L || x > W - R ? null : Math.min(DAYS, Math.floor((x - L) / bw)))
  }
  /** Cột trên điện thoại chỉ rộng cỡ 9px, nên chạm hụt một hai cột vẫn mở đúng ngày có khoản gần nhất. */
  const openDay = (at: number) => {
    const near = [0, -1, 1, -2, 2].map((d) => at + d).find((d) => items.some((t) => dayOf(t) === d))
    if (near === undefined) return
    setDay(null)
    setOpened(near)
  }
  const keys: Record<string, (d: number) => number> = {
    ArrowRight: (d) => d + 1,
    ArrowLeft: (d) => d - 1,
    Home: () => 0,
    End: () => DAYS,
  }

  return (
    <>
      <div
        className="plot"
        tabIndex={0}
        role="group"
        aria-label="Biểu đồ dự báo, dùng phím mũi tên để xem từng ngày"
        onPointerMove={(e) => point(e.clientX)}
        onPointerDown={(e) => point(e.clientX)}
        onPointerLeave={() => setDay(null)}
        onBlur={() => setDay(null)}
        onClick={(e) => {
          if (!app || opened !== null) return
          const x = e.clientX - ref.current!.getBoundingClientRect().left
          if (x >= L && x <= W - R) openDay(Math.min(DAYS, Math.floor((x - L) / bw)))
        }}
        onKeyDown={(e) => {
          if (app && e.key === 'Enter' && e.target === e.currentTarget && day !== null) return openDay(day)
          if (!keys[e.key]) return
          e.preventDefault()
          setDay(Math.max(0, Math.min(DAYS, day === null ? 0 : keys[e.key](day))))
        }}
      >
        <svg
          ref={ref}
          className="chart"
          height={H}
          role="img"
          aria-label={`Dự báo số dư quỹ 30 ngày, thấp nhất ${millions(curve[low])} ngày ${shortDate(dayAt(low))}`}
        >
          {W > 0 && (
            <>
              <defs>
                <linearGradient id="fund" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--chart-shade)" />
                  <stop offset="1" stopColor="var(--chart-shade-end)" />
                </linearGradient>
              </defs>
              {ticks.map((v) => (
                <g key={v}>
                  <path d={`M${L} ${Y(v)}H${W - R}`} stroke="var(--chart-grid)" />
                  <text x={L - 6} y={Y(v) + 4} textAnchor="end">
                    {v / 1e6}
                  </text>
                </g>
              ))}
              <path d={`${step(curve)}L${W - R} ${Y(min)}L${L} ${Y(min)}Z`} fill="url(#fund)" />
              {curve.map(
                (v, i) =>
                  v < SAFE && (
                    <rect
                      key={i}
                      x={X(i)}
                      y={Y(SAFE)}
                      width={bw + 0.5}
                      height={Y(v) - Y(SAFE)}
                      fill="var(--chart-below)"
                    />
                  ),
              )}
              <path d={`M${L} ${Y(SAFE)}H${W - R}`} stroke="var(--chart-limit)" strokeDasharray="5 4" />
              {next && (
                <path
                  d={step(saved)}
                  fill="none"
                  stroke="var(--chart-compare)"
                  strokeWidth="1.5"
                  strokeDasharray="3 4"
                />
              )}
              <path d={step(curve)} fill="none" stroke="var(--chart-in)" strokeWidth="2" strokeLinejoin="round" />
              <path
                d={`M${lx} ${tight ? top - 6 : top - 14}V${Y(curve[low]) - 8}`}
                stroke="var(--chart-cursor)"
                strokeDasharray="2 3"
              />
              <circle
                cx={lx}
                cy={Y(curve[low])}
                r="5"
                fill={danger ? 'var(--chart-limit)' : 'var(--chart-in)'}
                stroke="var(--card)"
                strokeWidth="2"
              />
              <text
                className="strong"
                x={tight ? W : lx + (flip ? -10 : 10)}
                y={top - 12}
                textAnchor={flip || tight ? 'end' : 'start'}
              >
                Thấp nhất {millions(curve[low])}, {shortDate(dayAt(low))}
              </text>
              <path d={`M${L} ${base}H${W - R}`} stroke="var(--chart-axis)" />
              {day !== null && (
                <g pointerEvents="none">
                  <rect x={X(day)} y={top} width={bw} height={H - 22 - top} fill="var(--chart-hover)" />
                  <circle
                    cx={X(day) + bw / 2}
                    cy={Y(curve[day])}
                    r="4"
                    fill="var(--card)"
                    stroke="var(--chart-in)"
                    strokeWidth="2"
                  />
                </g>
              )}
              {bars.map(({ t, at, h, y }) => (
                <g
                  key={t.id}
                  className="bar"
                  data-id={t.id}
                  onPointerDown={(e) => {
                    // Điện thoại không kéo cột: ngón tay che mất cột và dễ dời nhầm khi cuộn trang.
                    if (app) return
                    e.currentTarget.setPointerCapture(e.pointerId)
                    drag.current = { id: t.id, x: e.clientX, from: slotOf(t), to: slotOf(t) }
                  }}
                  onPointerMove={(e) => {
                    const d = drag.current
                    if (!d) return
                    const to = Math.max(0, Math.min(DAYS, d.from + Math.round((e.clientX - d.x) / bw)))
                    if (to !== d.to) {
                      d.to = to
                      onPreview({ id: d.id, offset: to })
                    }
                  }}
                  onPointerUp={() => {
                    const d = drag.current
                    drag.current = null
                    if (!d) return
                    if (d.to !== d.from) onMove({ id: d.id, offset: d.to })
                    else {
                      onPreview(null)
                      onOpen(d.id)
                    }
                  }}
                  onPointerCancel={() => {
                    drag.current = null
                    onPreview(null)
                  }}
                >
                  <rect
                    x={X(at) + 1}
                    y={y}
                    width={Math.max(4, bw - 2)}
                    height={h}
                    rx="2"
                    fill={t.kind === 'in' ? 'var(--chart-in)' : 'var(--chart-out)'}
                  />
                </g>
              ))}
              {Array.from({ length: DAYS + 1 }, (_, o) => o)
                .filter((o) => o % (small ? 10 : 5) === 0)
                .map((o) => (
                  <text
                    key={o}
                    x={o ? X(o) + bw / 2 : L}
                    y={H - 4}
                    textAnchor={o === 0 ? 'start' : o === DAYS ? 'end' : 'middle'}
                    dx={o === DAYS ? bw / 2 : 0}
                  >
                    {o ? shortDate(dayAt(o)) : 'Nay'}
                  </text>
                ))}
            </>
          )}
        </svg>
        {day !== null && (
          <div
            className="tip"
            role="status"
            style={
              X(day) > W / 2
                ? { right: Math.max(0, Math.min(W - X(day) + 10, W - TIP)) }
                : { left: Math.max(0, Math.min(X(day) + bw + 10, W - TIP)) }
            }
          >
            <strong>{day ? shortDate(dayAt(day)) : 'Hôm nay'}</strong>
            <dl>
              <dt>Tiền vào</dt>
              <dd>{signed(sum(today.filter((t) => t.kind === 'in')), '+')}</dd>
              <dt>Tiền ra</dt>
              <dd>{signed(sum(today.filter((t) => t.kind === 'out')), '−')}</dd>
              <dt>Số dư cuối ngày</dt>
              <dd className={curve[day] < SAFE ? 'low' : undefined}>{millions(curve[day])}</dd>
            </dl>
            {today.length > 0 && <p>{today.map((t) => t.name).join('; ')}</p>}
          </div>
        )}
      </div>
      {/* Nằm ngoài khung biểu đồ, để chạm trong bảng không bị tính là chạm vào biểu đồ. */}
      {app && opened !== null && (
        <DaySheet
          book={book}
          items={items.filter((t) => slotOf(t) === opened)}
          onClose={() => setOpened(null)}
          onOpen={onOpen}
          onMove={(m) => {
            setOpened(null)
            onMove(m)
          }}
        />
      )}
    </>
  )
}
