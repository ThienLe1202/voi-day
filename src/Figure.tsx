import type { ReactNode } from 'react'
import { millions } from './data'

/** Số tiền với phần đơn vị nhỏ, căn theo đỉnh chữ. */
export const Amount = ({ text, unit }: { text: string; unit: string }) => (
  <span className="amount money">
    {text}
    <small>{unit}</small>
  </span>
)
export const Short = ({ n, sign = '' }: { n: number; sign?: string }) => (
  <Amount text={sign + millions(n).replace(' tr', '')} unit="tr" />
)
/** Số tiền chính trong khung: khung rộng hiện đủ từng đồng, khung hẹp dùng số rút gọn. */
const Full = ({ n }: { n: number }) => (
  <>
    <span className="full">
      <Amount text={n.toLocaleString('vi-VN')} unit="₫" />
    </span>
    <span className="brief">
      <Short n={n} />
    </span>
  </>
)

/** Đơn vị trống cho số đếm, giữ dòng dưới thẳng hàng với các khung có đơn vị tiền. */
const BLANK = '\u200b'

/** Một số chính trong khung riêng: nhãn, số, một dòng giải thích. Có `onOpen` thì cả khung bấm được để mở màn chi tiết. */
export function Figure({
  label,
  n,
  count,
  note,
  ahead,
  alert,
  onOpen,
}: {
  label: string
  n: number
  /** `n` là số đếm, không phải tiền */ count?: boolean
  note: string
  /** dòng nhắc thêm, đậm hơn dòng giải thích */ ahead?: string
  alert?: boolean
  onOpen?: () => void
}) {
  const body: ReactNode = (
    <>
      <span>{label}</span>
      <b>{count ? <Amount text={n.toLocaleString('vi-VN')} unit={BLANK} /> : <Full n={n} />}</b>
      <small data-alert={alert ? '' : undefined}>{note.replace(/ (tr|₫)(?![\p{L}])/gu, '\u00a0$1')}</small>
      {ahead && <small data-ahead="">{ahead}</small>}
    </>
  )
  return onOpen ? <button onClick={onOpen}>{body}</button> : <div>{body}</div>
}
