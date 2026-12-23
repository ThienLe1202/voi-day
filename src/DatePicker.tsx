import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { CalendarBlankIcon } from '@phosphor-icons/react'
import { vi } from 'react-day-picker/locale'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { dayAt, offsetOf } from './data'

const toDate = (value: string) => new Date(`${value}T12:00:00`)

export function DatePicker({
  id,
  value,
  onChange,
  max,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  max?: string
}) {
  const [open, setOpen] = useState(false)
  const pick = (d: Date) => {
    const p = (n: number) => String(n).padStart(2, '0')
    onChange(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`)
    setOpen(false)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="lg" className="w-full justify-between font-normal" id={id} type="button">
          {value ? (
            toDate(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
          ) : (
            <span className="text-muted-foreground">Chọn ngày</span>
          )}
          <CalendarBlankIcon size={16} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end">
        <Calendar
          mode="single"
          required
          locale={vi}
          selected={value ? toDate(value) : undefined}
          defaultMonth={toDate(value || dayAt(0))}
          onSelect={pick}
          disabled={max ? { after: toDate(max) } : undefined}
          className="[--cell-size:--spacing(10)]"
        />
        {(!value || offsetOf(value) !== 0) && (
          <div className="border-t p-2">
            <Button variant="ghost" size="lg" className="w-full" type="button" onClick={() => pick(toDate(dayAt(0)))}>
              Hôm nay
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
