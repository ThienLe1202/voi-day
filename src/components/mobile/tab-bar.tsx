import type { Icon } from '@phosphor-icons/react'

export type Tab = { href: string; label: string; Icon: Icon; on: boolean; count?: number; onPress?: () => void }

/** Thanh tab ở đáy. Bấm lại tab đang mở thì cuộn về đầu trang. */
export const TabBar = ({ tabs }: { tabs: Tab[] }) => (
  <nav className="m-tabbar" aria-label="Chính">
    {tabs.map(({ href, label, Icon, on, count, onPress }) => (
      <a
        key={href}
        href={href}
        aria-current={on ? 'page' : undefined}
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
        </span>
        {label}
      </a>
    ))}
  </nav>
)
