export type PageTab = { href: string; label: string; on: boolean; count?: number; onPress?: () => void }

/** Các trang trong nhóm đang mở, nằm ngay dưới thanh đầu. */
export const PageTabs = ({ label, tabs }: { label: string; tabs: PageTab[] }) => (
  <nav className="m-pagetabs" aria-label={label}>
    {tabs.map(({ href, label, on, count, onPress }) => (
      <a key={href} href={href} aria-current={on ? 'page' : undefined} onClick={onPress}>
        {label}
        {!!count && <small>{count}</small>}
      </a>
    ))}
  </nav>
)
