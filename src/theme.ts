import { useEffect, useState } from 'react'

export const THEMES = { light: 'Sáng', dark: 'Tối', system: 'Theo máy' } as const
export type Theme = keyof typeof THEMES
const KEY = 'voi-day-giao-dien',
  root = document.documentElement
const night = matchMedia('(prefers-color-scheme: dark)')

function saved(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}
/** "Theo máy" nghe theo data-theme nếu nơi nhúng trang có đặt, không thì theo hệ điều hành. */
const resolve = (theme: Theme) =>
  theme !== 'system'
    ? theme
    : root.dataset.theme === 'dark' || root.dataset.theme === 'light'
      ? root.dataset.theme
      : night.matches
        ? 'dark'
        : 'light'

/** Mọi màu đổi theo lớp .dark trên thẻ <html>, giá trị nằm ở theme.css. */
function paint(theme: Theme) {
  const mode = resolve(theme)
  root.classList.toggle('dark', mode === 'dark')
  // Thanh trạng thái của điện thoại cùng màu với nền trang.
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', mode === 'dark' ? '#111113' : '#ffffff')
  return mode
}
// Chạy ngay khi tải để trang không nháy nền sáng trước khi vào nền tối.
paint(saved())

export function useTheme() {
  const [theme, setTheme] = useState(saved),
    [mode, setMode] = useState(() => resolve(theme))
  useEffect(() => {
    const update = () => setMode(paint(theme)),
      host = new MutationObserver(update)
    update()
    night.addEventListener('change', update)
    host.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => {
      night.removeEventListener('change', update)
      host.disconnect()
    }
  }, [theme])
  const choose = (next: Theme) => {
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* trình duyệt chặn lưu trữ: chỉ đổi cho lần mở này */
    }
    setTheme(next)
  }
  return { theme, mode, choose }
}
