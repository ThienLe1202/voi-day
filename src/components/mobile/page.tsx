import { type ReactNode, useEffect, useRef } from 'react'
import { AppBar } from './app-bar'
import { useExit } from './use-exit'

/** Trang con có địa chỉ riêng, trượt từ phải sang và phủ cả thanh tab. `footer` dính ở đáy. */
export function Page({
  title,
  onBack,
  actions,
  footer,
  children,
}: {
  title: string
  onBack: () => void
  actions?: ReactNode
  footer?: ReactNode
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  useExit(ref)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  return (
    <article ref={ref} className="m-page" data-state="open" data-from="side" tabIndex={-1} aria-label={title}>
      <AppBar title={<h1>{title}</h1>} onBack={onBack} actions={actions} />
      <div className="m-scroll m-grouped">{children}</div>
      {footer && <ActionBar>{footer}</ActionBar>}
    </article>
  )
}

/** Thanh chứa việc chính, dính ở đáy trang trong tầm ngón cái. */
export const ActionBar = ({ fixed, children }: { fixed?: boolean; children: ReactNode }) => (
  <div className="m-actions" data-fixed={fixed ? '' : undefined}>
    {children}
  </div>
)
