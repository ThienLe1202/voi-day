import type { ReactNode } from 'react'

/** Đầu màn: câu tóm tắt, `end` là nút phụ cùng hàng khi đang chọn nhiều dòng. */
export const ScreenHead = ({ title, note, end }: { title: ReactNode; note?: ReactNode; end?: ReactNode }) => (
  <div className="m-head">
    <div className="m-head-line">
      <h1>{title}</h1>
      {end}
    </div>
    {note && <p>{note}</p>}
  </div>
)
