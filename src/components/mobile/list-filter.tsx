import { useState } from 'react'
import { SlidersHorizontalIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { type Chip, Chips } from './chips'
import { Sheet } from './sheet'

/** Một điều kiện trong bảng lọc. Giá trị `all` nghĩa là không lọc. */
export type FilterField = { label: string; items: Chip[]; value: string; onChange: (id: string) => void }

type Props = {
  /** điều kiện hay dùng nhất, hiện sẵn thành hàng thẻ */ main: FilterField
  /** các điều kiện còn lại, nằm trong bảng lọc. Không có thì không hiện nút lọc. */ more?: FilterField[]
  /** tên bảng lọc */ title?: string
  /** số dòng đang khớp, ví dụ "69 giao dịch" */ result?: string
}

/** Bộ lọc chung của mọi danh sách: thẻ vuốt ngang dính dưới thanh đầu, nút mở bảng lọc đứng yên ở mép phải. */
export function ListFilter({ main, more = [], title = 'Bộ lọc', result }: Props) {
  const [open, setOpen] = useState(false)
  const count = more.filter((f) => f.value !== 'all').length
  return (
    <div className="m-filterrow">
      <Chips
        scroll
        {...main}
        onChange={(id) => {
          main.onChange(id)
          // Đang ở giữa danh sách cũ thì danh sách mới bắt đầu lại từ đầu.
          scrollTo(0, 0)
        }}
      />
      {more.length > 0 && (
        <button
          type="button"
          className="m-icon m-filter"
          aria-label={count ? `Bộ lọc, đang lọc ${count} điều kiện` : 'Bộ lọc'}
          onClick={() => setOpen(true)}
        >
          <SlidersHorizontalIcon size={20} />
          {count > 0 && <small>{count}</small>}
        </button>
      )}
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}>
          {more.map((f) => (
            <div className="m-field" key={f.label}>
              <h3>{f.label}</h3>
              <Chips {...f} />
            </div>
          ))}
          <div data-actions="" className="flex gap-3">
            <Button variant="secondary" disabled={!count} onClick={() => more.forEach((f) => f.onChange('all'))}>
              Xoá lọc
            </Button>
            <Button onClick={() => setOpen(false)}>Xem {result}</Button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

/** Danh sách trống. Có `onClear` thì hiện nút bỏ hết điều kiện lọc. */
export const ListEmpty = ({ text, onClear }: { text: string; onClear?: () => void }) => (
  <div className="m-empty">
    <p>{text}</p>
    {onClear && (
      <Button variant="link" size="lg" onClick={onClear}>
        Xoá lọc
      </Button>
    )}
  </div>
)
