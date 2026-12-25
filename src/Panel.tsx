import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { PageContent, useApp } from '@/components/mobile'
import { XIcon } from '@phosphor-icons/react'
import { useLayer } from './back'

const WIDE = '(min-width: 1100px)'

/** Màn hình đủ rộng để đặt thêm một cột bên phải. */
export const useWide = () => useMedia(WIDE)
/** Màn hẹp có thanh điều hướng nằm dưới đáy. Trùng mốc 860px trong styles.css. */
export const useNarrow = () => useMedia('(max-width: 860px)')
function useMedia(query: string) {
  const [wide, setWide] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const media = matchMedia(query),
      update = () => setWide(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return wide
}

/** Khung chi tiết: nằm cạnh danh sách trên màn hình rộng, phủ toàn màn hình khi hẹp. */
export function Panel({
  title,
  actions,
  onClose,
  children,
}: {
  title: string
  actions?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const wide = useWide(),
    app = useApp(),
    ref = useRef<HTMLElement>(null)
  // Khi hẹp thì khung là một hộp, hộp tự lo nút lùi.
  useLayer(wide, onClose)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    return () => back?.focus?.({ preventScroll: true })
  }, [])
  const tools = (
    <div className="-mt-1.5 -mr-2 flex shrink-0 gap-1">
      {actions}
      <Button
        variant="ghost"
        size="icon"
        className="text-muted-foreground"
        aria-label="Đóng chi tiết"
        onClick={onClose}
      >
        <XIcon size={18} />
      </Button>
    </div>
  )

  if (app)
    return (
      <Dialog open onOpenChange={(v) => !v && onClose()}>
        <PageContent title={title} actions={actions} aria-describedby={undefined}>
          {children}
        </PageContent>
      </Dialog>
    )
  if (!wide)
    return (
      <Dialog open onOpenChange={(v) => !v && onClose()}>
        <DialogContent
          showCloseButton={false}
          data-full=""
          className="inset-0 block max-h-none max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-none border-0 sm:max-w-none"
          aria-describedby={undefined}
        >
          <div className="flex justify-between gap-3">
            <DialogTitle className="pr-0 text-subhead">{title}</DialogTitle>
            {tools}
          </div>
          {children}
        </DialogContent>
      </Dialog>
    )
  return (
    <aside
      ref={ref}
      className="panel"
      tabIndex={-1}
      aria-label={`Chi tiết ${title}`}
      onKeyDown={(e) => e.key === 'Escape' && !e.defaultPrevented && onClose()}
    >
      <div className="flex justify-between gap-3">
        <h2 className="text-subhead">{title}</h2>
        {tools}
      </div>
      {children}
    </aside>
  )
}
