import { Button } from '@/components/ui/button'
import { ArrowSquareOutIcon, CheckIcon, ClipboardTextIcon } from '@phosphor-icons/react'
import { ChannelIcon } from './Channels'
import { Thumb } from './Products'
import { type Market, SELLER_URL, lostRows } from './channels'
import type { Book } from './data'
import { findVariant, levels } from './shop'

export type LostActions = {
  /** mở Kiểm kho của sản phẩm */ onCount: (product: string) => void
  onFound: (variant: string) => void
  /** ghi lại việc đã tắt hoặc bật phân loại trên sàn */ onOff: (variant: string, c: Market, off: boolean) => void
}

/** Hàng nhân viên không tìm thấy lúc đóng gói. Web riêng tự hiện số còn lại, còn trên sàn thì chủ shop tự tắt rồi đánh dấu. */
export function LostList({ book, onCount, onFound, onOff }: LostActions & { book: Book }) {
  const rows = lostRows(book),
    all = levels(book)
  if (!rows.length) return null
  return (
    <section className="lost" aria-labelledby="lost-title">
      <h2 id="lost-title" className="text-heading">
        Hàng báo không tìm thấy
      </h2>
      <ul>
        {rows.map(({ variant: id, lost, on }) => {
          const { product: p, variant: v } = findVariant(book, id),
            name = `${p.name}, ${v.name}`,
            free = Math.max(0, all[id].free)
          return (
            <li key={id}>
              <div className="what">
                <Thumb p={p} color={v.name} />
                <div>
                  <b>{name}</b>
                  <p>
                    {lost.qty
                      ? `Sổ ghi thêm ${lost.qty} món nhưng không tìm thấy khi đóng gói đơn ${lost.code}. Web riêng đang hiện còn ${free}.`
                      : `Đã có hàng lại, còn bán được ${free}. Bật lại trên sàn để bán tiếp.`}
                  </p>
                </div>
                {lost.qty > 0 && (
                  <div className="acts">
                    <Button size="sm" variant="secondary" onClick={() => onCount(p.id)}>
                      <ClipboardTextIcon size={14} />
                      Kiểm kho
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`Đã tìm thấy ${name}`} onClick={() => onFound(id)}>
                      Đã tìm thấy
                    </Button>
                  </div>
                )}
              </div>
              {on
                .filter((x) => lost.qty > 0 || x.off)
                .map(({ channel: c, shown, off }) => (
                  <div key={c} className="where">
                    <ChannelIcon c={c} size={16} />
                    <span>
                      {lost.qty > 0 && off
                        ? `Đã tắt trên ${c}`
                        : lost.qty > 0
                          ? shown
                            ? `${c} vẫn hiện còn ${shown}, cần tắt phân loại này`
                            : `${c} đang hiện hết hàng`
                          : `${c} đang tắt phân loại này`}
                    </span>
                    {(lost.qty > 0 ? !off && shown > 0 : true) && (
                      <div className="acts">
                        <Button asChild size="sm" variant="ghost">
                          <a href={SELLER_URL[c]} target="_blank" rel="noreferrer">
                            Mở {c}
                            <ArrowSquareOutIcon size={14} />
                          </a>
                        </Button>
                        <Button
                          size="sm"
                          variant="soft"
                          aria-label={`${lost.qty ? 'Đã tắt' : 'Đã bật lại'} ${name} trên ${c}`}
                          onClick={() => onOff(id, c, lost.qty > 0)}
                        >
                          <CheckIcon size={14} />
                          {lost.qty ? 'Đã tắt' : 'Đã bật lại'}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
