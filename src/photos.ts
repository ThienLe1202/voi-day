import { plain } from '@/lib/utils'
import type { Product } from './shop'

/** Ảnh minh hoạ kèm theo bản mẫu, đặt tên theo mã sản phẩm và màu, ví dụ "VN-RUN-den.jpg". Nguồn và giấy phép ghi ở photos/NGUON.md. */
const FILES = import.meta.glob<string>('./photos/*.jpg', { eager: true, query: '?url', import: 'default' })
export const photoOf = (p: Product, color: string): string | undefined =>
  FILES[`./photos/${p.sku}-${plain(color).replace(/ /g, '-')}.jpg`]
/** Ảnh đại diện: màu đầu tiên của sản phẩm có ảnh. */
export const coverOf = (p: Product) => p.variants.map((v) => photoOf(p, v.name.split(', ')[0])).find(Boolean)
