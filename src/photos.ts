import { plain } from '@/lib/utils'
import type { Product } from './shop'

/** Ảnh minh hoạ kèm theo bản mẫu, đặt tên theo mã sản phẩm và màu, ví dụ "VN-RUN-den.jpg". Nguồn và giấy phép ghi ở photos/NGUON.md. */
const FILES = import.meta.glob<string>('./photos/*.jpg', { eager: true, query: '?url', import: 'default' })
export const photoOf = (p: Product, color: string): string | undefined =>
  FILES[`./photos/${p.sku}-${plain(color).replace(/ /g, '-')}.jpg`]
/** Ảnh đại diện: màu đầu tiên của sản phẩm có ảnh. */
export const coverOf = (p: Product) => p.variants.map((v) => photoOf(p, v.name.split(', ')[0])).find(Boolean)

/** Màu thật của sản phẩm cho ảnh minh hoạ và chấm chọn màu: [nền, nét vẽ]. Không đổi theo nền sáng hay tối. */
const INK: Record<string, [string, string]> = {
  Đen: ['#2a2a31', '#e9e9ee'],
  Trắng: ['#eceef2', '#5b6070'],
  Xám: ['#c5c8d0', '#3a3d47'],
  'Xanh navy': ['#22355e', '#dbe4fb'],
  Hồng: ['#f6c8d6', '#7c2742'],
  Đỏ: ['#c8323f', '#ffe9ea'],
  'Xanh rêu': ['#56653f', '#eef3e4'],
  'Đỏ đô': ['#7a2230', '#ffe9ea'],
  'Vàng nghệ': ['#d6962a', '#3d2a08'],
  'Trắng đen': ['linear-gradient(120deg,#eceef2 55%,#2a2a31 55%)', '#5b6070'],
}
export const inkOf = (color: string) => INK[color] ?? ['#dfe3f8', '#3a4a9c']
