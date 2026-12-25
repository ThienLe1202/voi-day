import { createContext, useContext, useEffect } from 'react'

/** Bật khi chủ shop xem trên điện thoại. Lúc đó hộp thoại, menu và ô chọn đổi sang bảng trượt hoặc trang phủ. */
export const AppMode = createContext(false)
export const useApp = () => useContext(AppMode)

const html = document.documentElement
/** Lúc mới mở web thì hiện thẳng, không trượt vào. */
html.dataset.still = ''
setTimeout(() => delete html.dataset.still, 600)

let still = 0
// Vuốt cạnh để lùi thì trình duyệt đã tự trượt trang, web không trượt thêm lần nữa.
addEventListener('popstate', (e) => {
  if ((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition) still = Date.now()
})
export const isStill = () =>
  'still' in html.dataset || Date.now() - still < 400 || matchMedia('(prefers-reduced-motion: reduce)').matches

/** Gắn dấu cho CSS, và đo phần màn hình bị bàn phím che để thanh ở đáy nằm trên bàn phím. */
export function useAppShell(on: boolean) {
  useEffect(() => {
    if (!on) return
    html.dataset.app = ''
    const view = window.visualViewport
    const measure = () => {
      const hidden = view && view.scale === 1 ? innerHeight - view.height - view.offsetTop : 0
      html.style.setProperty('--keyboard', `${Math.max(0, Math.round(hidden))}px`)
    }
    measure()
    view?.addEventListener('resize', measure)
    view?.addEventListener('scroll', measure)
    return () => {
      delete html.dataset.app
      html.style.removeProperty('--keyboard')
      view?.removeEventListener('resize', measure)
      view?.removeEventListener('scroll', measure)
    }
  }, [on])
}
