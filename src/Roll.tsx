import { cn } from '@/lib/utils'

const DIGITS = [...'0123456789']

/** Số lăn tại chỗ khi giá trị đổi, chữ số nào giữ nguyên thì đứng yên. Đánh khoá từ phải sang để hàng đơn vị luôn khớp
    hàng đơn vị. Trình đọc màn hình đọc số nguyên vẹn. */
export function Roll({ text, className }: { text: string; className?: string }) {
  const chars = [...text]
  return (
    <span className={cn('money', className)}>
      <span className="sr-only">{text}</span>
      <span className="roll" aria-hidden="true">
        {chars.map((c, i) => {
          const key = chars.length - i
          return /\d/.test(c) ? (
            <span className="digit" key={`d${key}`}>
              <span style={{ transform: `translateY(${-10 * Number(c)}%)` }}>
                {DIGITS.map((d) => (
                  <i key={d}>{d}</i>
                ))}
              </span>
            </span>
          ) : (
            <span key={`c${key}`}>{c}</span>
          )
        })}
      </span>
    </span>
  )
}
