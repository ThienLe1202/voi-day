import { type ClassValue, clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** Bỏ dấu và viết thường, để gõ "giay da" vẫn ra "Giày đá bóng". */
export const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()

/** Mọi ô tìm kiếm dùng chung hàm này: có đủ các từ đã gõ là khớp, không phân biệt dấu, hoa thường và thứ tự. */
export const matches = (text: string, query: string) => {
  const inside = plain(text)
  return plain(query)
    .trim()
    .split(/\s+/)
    .every((word) => inside.includes(word))
}

/** Báo cho tailwind-merge biết đây là cỡ chữ (khai báo ở shadcn.css), để không bị coi là màu chữ rồi bỏ mất. */
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['display', 'title', 'figure', 'heading', 'subhead', 'label', 'meta'] } },
})

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
