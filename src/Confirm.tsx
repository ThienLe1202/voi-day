import { type ReactNode, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

/** Hỏi lại trước một việc khó lấy lại. Tiêu điểm đứng ở nút Huỷ, nên bấm Enter theo quán tính không làm mất gì. */
export function Confirm({
  title,
  text,
  action,
  onClose,
  onConfirm,
}: {
  title: string
  text: ReactNode
  /** tên việc sẽ làm, ghi trên nút đỏ */ action: string
  onClose: () => void
  onConfirm: () => void
}) {
  const safe = useRef<HTMLButtonElement>(null)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        role="alertdialog"
        className="sm:max-w-[420px]"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          safe.current?.focus()
        }}
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{text}</DialogDescription>
        <div data-actions="" className="mt-2 flex justify-end gap-3">
          <Button ref={safe} variant="secondary" size="lg" type="button" onClick={onClose}>
            Huỷ
          </Button>
          <Button variant="destructive" size="lg" type="button" onClick={onConfirm}>
            {action}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
