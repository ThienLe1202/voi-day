import type { ReactNode } from 'react'
import { CaretRightIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'

/** Nhóm dòng có tên nhóm. `card` thì các dòng nằm trong một thẻ, không thì tràn hết chiều ngang. */
export const ListGroup = ({
  id,
  title,
  end,
  card,
  children,
}: {
  /** mốc để cuộn tới nhóm này */ id?: string
  title?: ReactNode
  /** nút nằm cùng hàng với tên nhóm */ end?: ReactNode
  card?: boolean
  children: ReactNode
}) => (
  <section id={id} className={card ? 'm-group m-card' : 'm-group'} style={id ? { scrollMarginTop: 120 } : undefined}>
    {title && (
      <div className="m-group-head">
        <h2>{title}</h2>
        {end}
      </div>
    )}
    <ul>{children}</ul>
  </section>
)

type CellProps = {
  /** mốc để cuộn tới đúng dòng */ id?: string
  /** ảnh hoặc icon bên trái */ media?: ReactNode
  title: ReactNode
  /** số tiền hoặc giá trị, thẳng hàng với tên */ value?: ReactNode
  /** thanh so sánh dưới tên, bề rộng tính theo dòng lớn nhất */ bar?: string
  note?: ReactNode
  /** nhãn hoặc chữ phụ ở mép phải của dòng `note` */ noteEnd?: ReactNode
  /** nhãn trạng thái, thẳng hàng với dòng cuối */ badges?: ReactNode
  foot?: ReactNode
  /** hiện mũi tên khi dòng mở ra trang khác */ chevron?: boolean
  /** đang ở chế độ chọn nhiều dòng */ picked?: boolean
  disabled?: boolean
  href?: string
  onPress?: () => void
  /** nút làm nhanh một việc ngay trên dòng. `under` thì nằm dưới chữ, không thì ở mép phải */ action?: {
    label: string
    /** đọc đủ tên việc và tên món cho trình đọc màn hình */ name: string
    run: () => void
    under?: boolean
  }
}
/** Một dòng danh sách: cả dòng là một vùng bấm. */
export function Cell({
  id,
  media,
  title,
  value,
  bar,
  note,
  noteEnd,
  foot,
  badges,
  chevron,
  picked,
  disabled,
  href,
  onPress,
  action,
}: CellProps) {
  const inside = (
    <>
      {media && <span className="m-cell-media">{media}</span>}
      <span className="m-cell-body">
        <span className="m-cell-line">
          <span className="m-cell-title">{title}</span>
          {value !== undefined && <span className="m-cell-value">{value}</span>}
        </span>
        {bar && (
          <span className="versus-bar" aria-hidden="true">
            <i style={{ width: bar }} />
          </span>
        )}
        {noteEnd ? (
          <span className="m-cell-line m-cell-pair">
            <span className="m-cell-note">{note}</span>
            {noteEnd}
          </span>
        ) : (
          note && <span className="m-cell-note">{note}</span>
        )}
        {(foot || badges) && (
          <span className="m-cell-line">
            <span className="m-cell-note">{foot}</span>
            {badges && <span className="m-cell-badges">{badges}</span>}
          </span>
        )}
      </span>
      {chevron && <CaretRightIcon size={16} className="m-cell-chevron" aria-hidden="true" />}
    </>
  )
  return (
    <li id={id} tabIndex={id ? -1 : undefined} className={action && (action.under ? 'm-act m-act-under' : 'm-act')}>
      {href ? (
        <a className="m-cell" href={href}>
          {inside}
        </a>
      ) : onPress ? (
        <button
          type="button"
          className="m-cell"
          disabled={disabled}
          role={picked === undefined ? undefined : 'checkbox'}
          aria-checked={picked}
          onClick={onPress}
        >
          {inside}
        </button>
      ) : (
        <div className="m-cell">{inside}</div>
      )}
      {action && (
        <Button variant="soft" className="h-11" aria-label={action.name} onClick={action.run}>
          {action.label}
        </Button>
      )}
    </li>
  )
}
