import { type Icon, LockSimpleIcon } from '@phosphor-icons/react'

export type Tab = {
  href: string
  label: string
  Icon: Icon
  on: boolean
  count?: number
  /** vì sao chưa dùng được, bấm vào vẫn mở để làm việc cần làm trước */ locked?: string
  onPress?: () => void
}

/** Thanh tab ở đáy. Bấm lại tab đang mở thì cuộn về đầu trang. */
export const TabBar = ({ tabs }: { tabs: Tab[] }) => (
  <nav className="m-tabbar" aria-label="Chính">
    {tabs.map(({ href, label, Icon, on, count, locked, onPress }) => (
      <a
        key={href}
        href={href}
        aria-current={on ? 'page' : undefined}
        aria-label={locked && `${label}, ${locked}`}
        data-locked={locked ? '' : undefined}
        onClick={(e) => {
          if (location.hash === href) {
            e.preventDefault()
            scrollTo({ top: 0, behavior: 'smooth' })
          }
          onPress?.()
        }}
      >
        <span className="m-tab-icon">
          <Icon size={24} weight={on ? 'fill' : 'regular'} />
          {!!count && <small>{count}</small>}
          {locked && (
            <span className="m-tab-lock">
              <LockSimpleIcon size={11} weight="fill" />
            </span>
          )}
        </span>
        {label}
      </a>
    ))}
  </nav>
)
