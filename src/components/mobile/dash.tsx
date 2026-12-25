import type { ReactNode } from 'react'
import { useApp } from './app-mode'

/** Màn tổng hợp trên điện thoại: các thẻ trắng xếp dọc trên nền xám. Trên máy tính không bọc gì thêm. */
export const Dash = ({ on = true, children }: { on?: boolean; children: ReactNode }) =>
  useApp() && on ? <div className="m-dash">{children}</div> : <>{children}</>

export type QuickAction = { label: string; icon: ReactNode; onPress: () => void }
/** Hàng việc làm nhanh ở đầu Trang chủ: icon trong ô tròn, tên việc bên dưới. */
export const QuickActions = ({ items, end }: { items: QuickAction[]; end?: ReactNode }) => (
  <div className="m-quick">
    {items.map(({ label, icon, onPress }) => (
      <button key={label} type="button" onClick={onPress}>
        <span>{icon}</span>
        {label}
      </button>
    ))}
    {end}
  </div>
)
