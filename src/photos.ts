import type { Product } from './shop'

/** Ảnh kèm theo bản mẫu. Nguồn ghi ở photos/NGUON.md. */
const FILES = import.meta.glob<string>('./photos/*.jpg', { eager: true, query: '?url', import: 'default' })
/** Ảnh của từng màu, theo mã sản phẩm. Sản phẩm không có ở đây thì hiện hình vẽ của nhóm hàng. */
const PHOTOS: Record<string, Record<string, string>> = {
  'VN-RUN': { Đen: 'giay-den', Trắng: 'giay-trang-navy' },
  'VN-CRT': { Trắng: 'thuong-ngay-trang' },
  'KD-RET': { 'Kem nâu': 'giay-kem-nau', Đen: 'thuong-ngay-den' },
  'KD-MAX': { Đen: 'giay-den-do', Trắng: 'giay-trang-xanh' },
  'OZ-LIT': { 'Xanh mint': 'giay-xanh-mint', Hồng: 'giay-hong', 'Xanh lá': 'giay-xanh-la' },
  'HX-CLS': { 'Xanh dương': 'thuong-ngay-xanh-duong', Trắng: 'thuong-ngay-trang' },
  'TR-EZY': { Đỏ: 'giay-do', 'Xanh ngọc': 'giay-xanh-ngoc' },
  'HX-STR': {
    'Xanh lá': 'thuong-ngay-xanh-la',
    Trắng: 'thuong-ngay-trang',
    'Xanh dương': 'thuong-ngay-xanh-duong',
    'Xanh mint': 'thuong-ngay-xanh-mint',
    Đỏ: 'thuong-ngay-do',
    'Kem nâu': 'giay-kem-nau',
  },
  'VN-DRY': { 'Xanh ngọc': 'ao-xanh-ngoc', Đỏ: 'ao-do', 'Xanh navy': 'ao-xanh-navy' },
  'KD-TEE': { 'Cam đất': 'ao-cam-dat', 'Xanh lá': 'ao-xanh-la' },
  'BR-GYM': { 'Xanh lá': 'ao-xanh-la', Đỏ: 'ao-do' },
  'KD-WND': {
    Đen: 'khoac-den',
    'Xanh cổ vịt': 'khoac-xanh-co-vit',
    'Đỏ đô': 'khoac-do-do',
    'Tím nhạt': 'khoac-tim-nhat',
  },
  'VN-SOC': { Trắng: 'vo-trang', Đen: 'vo-den', Hồng: 'vo-hong', 'Xanh mint': 'vo-xanh-mint' },
  'VN-SHO': { Đen: 'short-den', Xám: 'short-xam', 'Cam đỏ': 'short-cam-do' },
  'KD-JOG': { Đen: 'jogger-den', Xám: 'jogger-xam', 'Xanh navy': 'jogger-xanh-navy' },
  'KD-BAG': { Trắng: 'balo-trang', 'Xanh navy': 'balo-xanh-navy', 'Xanh rêu': 'balo-xanh-reu' },
  'OZ-LEG': { Đen: 'legging-den' },
  'BR-CAP': { Đen: 'non-den', Trắng: 'non-trang' },
}
export const photoOf = (p: Product, color: string): string | undefined =>
  FILES[`./photos/${PHOTOS[p.sku]?.[color]}.jpg`]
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
  'Kem nâu': ['#eadfc9', '#6b4a22'],
  'Xanh dương': ['#2457b8', '#e4edff'],
  'Xanh ngọc': ['#1f9fb0', '#e2fafd'],
  'Xanh mint': ['#b5dccb', '#1f4d3c'],
  'Xanh lá': ['#5aa52c', '#f0fbe6'],
  'Cam đất': ['#c0603f', '#fff0ea'],
  'Cam đỏ': ['#e5614c', '#fff0ea'],
  'Xanh cổ vịt': ['#1f3f45', '#dff3f6'],
  'Tím nhạt': ['#a898b8', '#2f2440'],
}
export const inkOf = (color: string) => INK[color] ?? ['#dfe3f8', '#3a4a9c']
