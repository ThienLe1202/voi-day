import { useRef } from 'react'
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { useApp } from '@/components/mobile'

/** Số dòng mỗi trang của các bảng dài và danh sách trên điện thoại. */
export const ROWS = 20
/** Trang thật sự hiện được: danh sách ngắn lại thì lùi về trang cuối còn dòng. */
export const pageIn = (page: number, total: number) => Math.min(page, Math.max(0, Math.ceil(total / ROWS) - 1))
export const pageOf = <T,>(list: T[], page: number) => {
  const at = pageIn(page, list.length) * ROWS
  return list.slice(at, at + ROWS)
}

/** Chuyển trang dưới bảng hoặc danh sách: "1–20 / 329 đơn". Vừa một trang thì không hiện. */
export function Pager({
  page,
  total,
  unit,
  onPage,
}: {
  /** tính từ 0 */ page: number
  total: number
  unit: string
  onPage: (page: number) => void
}) {
  const app = useApp(),
    box = useRef<HTMLElement>(null),
    at = pageIn(page, total),
    last = Math.ceil(total / ROWS) - 1
  if (last < 1) return null
  const go = (to: number) => {
    onPage(to)
    // Trang mới đọc từ dòng đầu, nên kéo đầu bảng về tầm nhìn nếu nó đã trôi lên trên.
    requestAnimationFrame(() => {
      if (app) return scrollTo(0, 0)
      const table = box.current?.previousElementSibling
      if (table && table.getBoundingClientRect().top < 0) table.scrollIntoView({ block: 'start' })
    })
  }
  return (
    <nav ref={box} className="pager" aria-label={`Chuyển trang ${unit}`}>
      <span className="num" role="status">
        {at * ROWS + 1}–{Math.min(total, (at + 1) * ROWS)} / {total} {unit}
      </span>
      <Button variant="outline" size="icon" aria-label="Trang trước" disabled={!at} onClick={() => go(at - 1)}>
        <CaretLeftIcon size={16} />
      </Button>
      <Button variant="outline" size="icon" aria-label="Trang sau" disabled={at === last} onClick={() => go(at + 1)}>
        <CaretRightIcon size={16} />
      </Button>
    </nav>
  )
}
