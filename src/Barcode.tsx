/** Mã vạch Code 39: mỗi ký tự 9 vạch, xen kẽ vạch đen và khoảng trắng, `w` là vạch rộng. Đủ dùng cho mã đơn. */
const BARS: Record<string, string> = {
  0: 'nnnwwnwnn',
  1: 'wnnwnnnnw',
  2: 'nnwwnnnnw',
  3: 'wnwwnnnnn',
  4: 'nnnwwnnnw',
  5: 'wnnwwnnnn',
  6: 'nnwwwnnnn',
  7: 'nnnwnnwnw',
  8: 'wnnwnnwnn',
  9: 'nnwwnnwnn',
  D: 'nnnnwwnnw',
  V: 'nwwnnnnnw',
  '*': 'nwnnwnwnn',
}
const WIDE = 3,
  /** khoảng trắng bắt buộc hai bên để máy quét nhận ra */ QUIET = 10

/** Mã vạch của mã đơn, quét vào ô tìm là mở được đơn. Có ký tự lạ thì không vẽ, chỉ còn mã bằng chữ. */
export function Barcode({ code }: { code: string }) {
  const chars = [...`*${code}*`]
  if (chars.some((c) => !BARS[c])) return null
  let x = QUIET
  const bars: { x: number; w: number }[] = []
  for (const c of chars) {
    ;[...BARS[c]].forEach((b, i) => {
      const w = b === 'w' ? WIDE : 1
      if (i % 2 === 0) bars.push({ x, w })
      x += w
    })
    x += 1
  }
  return (
    <svg
      className="barcode"
      viewBox={`0 0 ${x - 1 + QUIET} 44`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Mã vạch đơn ${code}`}
      shapeRendering="crispEdges"
    >
      {bars.map((b) => (
        <rect key={b.x} x={b.x} y={4} width={b.w} height={36} />
      ))}
    </svg>
  )
}
