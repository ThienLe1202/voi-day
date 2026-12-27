import { useState } from 'react'
import { Button } from '@/components/ui/button'

/** Hộp có ô nhập thì bấm ra ngoài, Esc, nút lùi, nút đóng và Huỷ đều đi qua `leave`: đã nhập dở thì hỏi lại, còn nguyên thì
    đóng luôn. */
export function useLeave(dirty: boolean, onClose: () => void) {
  const [asking, setAsking] = useState(false)
  return {
    asking,
    leave: () => (dirty ? setAsking(true) : onClose()),
    stay: () => setAsking(false),
    drop: onClose,
  }
}
export type Leave = ReturnType<typeof useLeave>

/** Các giá trị đang nhập có khác lúc mở hộp không. */
export function useChanged(values: unknown) {
  const now = JSON.stringify(values),
    [first] = useState(now)
  return now !== first
}

const focus = (button: HTMLButtonElement | null) => button?.focus()
/** Thay cho hàng nút của hộp trong lúc hỏi lại. */
export const LeaveBar = ({
  guard,
  ask = 'Bỏ nội dung đang nhập?',
  drop = 'Bỏ',
  stay = 'Nhập tiếp',
}: {
  guard: Leave
  ask?: string
  drop?: string
  stay?: string
}) => (
  <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
    <span className="text-sm font-medium">{ask}</span>
    <div className="ml-auto flex gap-3">
      <Button variant="secondary" size="lg" type="button" ref={focus} onClick={guard.stay}>
        {stay}
      </Button>
      <Button variant="destructive" size="lg" type="button" onClick={guard.drop}>
        {drop}
      </Button>
    </div>
  </div>
)
