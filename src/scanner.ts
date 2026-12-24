import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'
import type { Book } from './data'
import type { Product, Variant } from './shop'

/** Mã vạch nội bộ của một phân loại, 13 số theo kiểu EAN-13. Đầu 20 là dải số dành cho cửa hàng tự in.
    Bản mẫu tính mã từ id nên mỗi phân loại luôn có đúng một mã. */
export function barcodeOf(variant: string) {
  let h = 0x811c9dc5
  for (const c of variant) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0
  const body = `20${String(h).padStart(10, '0')}`
  const sum = [...body].reduce((n, d, i) => n + Number(d) * (i % 2 ? 3 : 1), 0)
  return body + ((10 - (sum % 10)) % 10)
}
export function findBarcode(b: Book, code: string): { product: Product; variant: Variant } | undefined {
  for (const product of b.products) {
    const variant = product.variants.find((v) => barcodeOf(v.id) === code)
    if (variant) return { product, variant }
  }
}
export const isBarcode = (s: string) => /^\d{8,14}$/.test(s)

/** Máy quét gõ như bàn phím nhưng nhanh hơn tay người nhiều: các phím cách nhau dưới chừng này mili giây. */
const FAST = 50
const isField = (el: Element | null): el is HTMLInputElement =>
  el instanceof HTMLInputElement && el.type !== 'checkbox' && el.type !== 'radio'
/** Trả ô nhập về chữ cũ, theo cách React nhận ra được. */
const restore = (el: HTMLInputElement, text: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, text)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

/** Nhận mã từ máy quét dù con trỏ đang ở đâu. Mã lỡ rơi vào ô khác, như ô số lượng, thì ô đó được trả lại như cũ.
    Gõ chữ khi không đứng ở ô nào thì chữ vào ô tìm `search`. */
export function useScanner(search: RefObject<HTMLInputElement | null>, onScan: (code: string) => void) {
  const latest = useRef(onScan)
  useLayoutEffect(() => {
    latest.current = onScan
  })
  useEffect(() => {
    let typed = '',
      at = 0,
      field: HTMLInputElement | null = null,
      before = ''
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      const fast = e.timeStamp - at < FAST
      if (e.key === 'Enter') {
        const code = typed
        typed = ''
        if (!fast || !isBarcode(code)) return
        // Không để Enter của máy quét bấm nhầm nút hay thu tiền.
        e.preventDefault()
        e.stopPropagation()
        if (field) restore(field, before)
        setTimeout(() => latest.current(code))
        return
      }
      if (e.key.length !== 1) return
      if (!fast) {
        const el = document.activeElement
        typed = ''
        field = isField(el) ? el : null
        const free = !field && !(el instanceof HTMLTextAreaElement)
        if (free && e.key !== ' ' && !document.querySelector('[role=dialog], [role=menu], [role=listbox]')) {
          field = search.current
          field?.focus()
        }
        before = field?.value ?? ''
      }
      typed += e.key
      at = e.timeStamp
    }
    addEventListener('keydown', key, true)
    return () => removeEventListener('keydown', key, true)
  }, [search])
}
