import { type RefObject, useLayoutEffect } from 'react'
import { isStill } from './app-mode'

/** Trang hay bảng bị gỡ khỏi cây ngay khi đóng, nên để lại một bản sao tĩnh chạy nốt chuyển động đóng rồi tự xoá. */
export function useExit(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current
    return () => {
      // data-state là closed thì Radix đã chạy xong chuyển động đóng.
      if (!el?.isConnected || el.dataset.state === 'closed' || isStill()) return
      const copy = el.cloneNode(true) as HTMLElement,
        from = el.querySelector('.m-scroll'),
        to = copy.querySelector('.m-scroll')
      copy.removeAttribute('role')
      copy.removeAttribute('id')
      copy.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'))
      copy.dataset.state = 'closed'
      copy.dataset.copy = ''
      copy.inert = true
      copy.setAttribute('aria-hidden', 'true')
      document.body.append(copy)
      if (from && to) to.scrollTop = from.scrollTop
      copy.addEventListener('animationend', (e) => e.target === copy && copy.remove())
      setTimeout(() => copy.remove(), 500)
    }
  }, [ref])
}
