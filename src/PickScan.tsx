import { useRef, useState } from 'react'
import { BarcodeIcon } from '@phosphor-icons/react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import type { Book } from './data'
import { barcodeOf, useScanner } from './scanner'
import { type Line, findVariant } from './shop'

/** Quét mã vạch để đánh dấu món vừa lấy, tránh lấy nhầm màu hoặc size. Không có máy quét thì gõ SKU rồi Enter. */
export function PickScan({
  book,
  lines,
  got,
  onGot,
}: {
  book: Book
  lines: Line[]
  got: string[]
  onGot: (next: string[]) => void
}) {
  const [text, setText] = useState(''),
    [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null),
    field = useRef<HTMLInputElement>(null)
  const check = (typed: string) => {
    const code = typed.trim()
    if (!code) return
    const all = lines.map((l) => ({ id: l.variant, ...findVariant(book, l.variant) })),
      exact = all.filter((x) => barcodeOf(x.id) === code),
      hits = exact.length ? exact : all.filter((x) => x.product.sku.toLowerCase() === code.toLowerCase()),
      nameOf = (x: (typeof all)[number]) => `${x.product.name}, ${x.variant.name}`
    setText('')
    if (!hits.length)
      return setSaid({ ok: false, text: `Mã ${code} không có trong đơn này. Kiểm tra lại món vừa lấy.` })
    if (hits.length > 1)
      return setSaid({
        ok: false,
        text: `Đơn có ${hits.length} phân loại cùng SKU ${code}. Quét mã vạch trên từng món.`,
      })
    if (!got.includes(hits[0].id)) onGot([...got, hits[0].id])
    setSaid({ ok: true, text: `Đúng món: ${nameOf(hits[0])}.` })
  }
  useScanner(field, check)
  return (
    <div className="grid gap-1.5">
      <InputGroup>
        <InputGroupInput
          ref={field}
          aria-label="Quét mã vạch hoặc nhập SKU món vừa lấy"
          placeholder="Quét mã vạch hoặc nhập SKU"
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            check(text)
          }}
        />
        <InputGroupAddon>
          <BarcodeIcon size={16} />
        </InputGroupAddon>
      </InputGroup>
      <p role="status" className={said && !said.ok ? 'text-meta text-danger' : 'text-meta text-muted-foreground'}>
        {said?.text}
      </p>
    </div>
  )
}
