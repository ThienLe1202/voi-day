import { type ComponentProps, type PointerEvent, type ReactNode, useRef } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { XIcon } from '@phosphor-icons/react'
import { useLayer } from '@/back'
import { AppBar } from './app-bar'
import { ActionBar } from './page'
import { useExit } from './use-exit'

type ContentProps = ComponentProps<typeof DialogPrimitive.Content>

function Overlay() {
  const ref = useRef<HTMLDivElement>(null)
  useExit(ref)
  return <DialogPrimitive.Overlay ref={ref} className="m-overlay" />
}

/** Bảng trượt từ đáy lên. Đóng bằng cách kéo xuống, bấm ra ngoài, nút đóng hoặc nút lùi. */
export function SheetContent({ children, showClose = true, ...props }: ContentProps & { showClose?: boolean }) {
  const ref = useRef<HTMLDivElement>(null),
    close = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ y: number; at: number; by: number } | null>(null)
  useExit(ref)
  const start = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, at: e.timeStamp, by: 0 }
    ref.current!.style.transition = 'none'
  }
  const move = (e: PointerEvent) => {
    if (!drag.current) return
    drag.current.by = Math.max(0, e.clientY - drag.current.y)
    ref.current!.style.translate = `0 ${drag.current.by}px`
  }
  const end = (e: PointerEvent) => {
    if (!drag.current) return
    const { by, at } = drag.current,
      sheet = ref.current!
    drag.current = null
    const flick = by > 24 && by / (e.timeStamp - at) > 0.5
    if (e.type === 'pointerup' && (by > 120 || flick)) close.current?.click()
    // Hộp đang nhập dở sẽ hỏi lại thay vì đóng, nên bảng trở về chỗ cũ.
    requestAnimationFrame(() => {
      sheet.style.transition = ''
      sheet.style.translate = ''
    })
  }
  return (
    <DialogPrimitive.Portal>
      <Overlay />
      <DialogPrimitive.Content
        ref={ref}
        data-slot="dialog-content"
        // Mở bảng thì không tự bật bàn phím. Ô nào cần nhập ngay thì tự đặt autoFocus.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ref.current?.focus()
        }}
        {...props}
        className="m-sheet"
      >
        <div className="m-grab" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
        <div className="m-scroll">{children}</div>
        <DialogPrimitive.Close ref={close} className="m-close" aria-label="Đóng" hidden={!showClose}>
          <XIcon size={16} weight="bold" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useLayer(true, onClose)
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <SheetContent aria-describedby={undefined}>
        <DialogPrimitive.Title className="m-sheet-title">{title}</DialogPrimitive.Title>
        {children}
      </SheetContent>
    </DialogPrimitive.Root>
  )
}

/** Hộp phủ kín màn hình. `title` có thì là trang chi tiết có nút quay lại, không có thì là biểu mẫu có nút đóng và tự
    đặt DialogTitle bên trong. */
export function PageContent({
  title,
  actions,
  footer,
  grouped,
  bare,
  children,
  ...props
}: Omit<ContentProps, 'title'> & {
  title?: string
  actions?: ReactNode
  /** việc chính, dính ở đáy */ footer?: ReactNode
  /** nội dung là các thẻ trên nền xám */ grouped?: boolean
  /** không có thanh đầu trang, dùng cho trang tìm kiếm */ bare?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null),
    close = useRef<HTMLButtonElement>(null)
  useExit(ref)
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Content
        ref={ref}
        data-slot="dialog-content"
        data-full=""
        data-from={title ? 'side' : 'bottom'}
        onOpenAutoFocus={(e) => {
          if (bare) return
          e.preventDefault()
          ref.current?.focus()
        }}
        {...props}
        className={bare ? 'm-page m-bare' : 'm-page'}
      >
        {title !== undefined && (
          <AppBar
            title={<DialogPrimitive.Title>{title}</DialogPrimitive.Title>}
            onBack={() => close.current?.click()}
            actions={actions}
          />
        )}
        {bare ? children : <div className={grouped ? 'm-scroll m-grouped' : 'm-scroll'}>{children}</div>}
        {footer && <ActionBar>{footer}</ActionBar>}
        <DialogPrimitive.Close
          ref={close}
          className={bare ? 'm-cancel' : 'm-close'}
          aria-label="Đóng"
          hidden={title !== undefined}
        >
          {bare ? 'Huỷ' : <XIcon size={16} weight="bold" />}
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
