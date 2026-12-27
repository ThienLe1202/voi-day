import * as React from 'react'
import { cn } from '@/lib/utils'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

/** Nhóm chọn một, dựng trên ToggleGroup của shadcn/ui. Bấm lại mục đang chọn thì giữ nguyên, không bỏ chọn. */
function Segmented({
  className,
  onValueChange,
  ...props
}: {
  className?: string
  value: string
  onValueChange: (value: string) => void
  children: React.ReactNode
  style?: React.CSSProperties
  'aria-label'?: string
}) {
  return (
    <ToggleGroup
      type="single"
      spacing={1}
      className={cn('h-10 w-full rounded-lg bg-muted p-[3px]', className)}
      onValueChange={(v) => v && onValueChange(v)}
      {...props}
    />
  )
}

function SegmentedItem({ className, ...props }: React.ComponentProps<typeof ToggleGroupItem>) {
  return (
    <ToggleGroupItem
      className={cn(
        'h-full flex-auto px-2 max-[350px]:px-1 text-sm font-medium text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-selected data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:shadow-sm',
        className,
      )}
      {...props}
    />
  )
}

export { Segmented, SegmentedItem }
