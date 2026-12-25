import type { ReactNode } from 'react'
import { CaretLeftIcon } from '@phosphor-icons/react'

/** Thanh đầu của trang con: nút quay lại, tên trang ở giữa, việc phụ bên phải. */
export const AppBar = ({ title, onBack, actions }: { title: ReactNode; onBack: () => void; actions?: ReactNode }) => (
  <header className="m-appbar">
    <button type="button" className="m-icon" aria-label="Quay lại" onClick={onBack}>
      <CaretLeftIcon size={22} />
    </button>
    <div className="m-appbar-title">{title}</div>
    <div className="m-appbar-end">{actions}</div>
  </header>
)
