import { useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { EyeIcon, ImageIcon, PaletteIcon, StarIcon, UploadSimpleIcon, XIcon } from '@phosphor-icons/react'
import { useApp } from '@/components/mobile'
import { Confirm } from './Confirm'
import { LeaveBar, useLeave } from './Leave'
import { ICONS, MoneyField } from './Products'
import { inkOf, photoOf } from './photos'
import { type WebListing, partsOf } from './channels'
import { type Book, dayAt, dong } from './data'
import { type Product, levels } from './shop'

const MAX_PHOTOS = 6
export function Photo({ src: raw, p, className }: { src?: string; p: Product; className?: string }) {
  const src = raw?.startsWith('art:') ? (photoOf(p, raw.slice(4)) ?? raw) : raw
  if (src && !src.startsWith('art:')) return <img src={src} alt="" className={cn('photo object-cover', className)} />
  const Icon = src ? ICONS[p.group] : ImageIcon,
    [background, color] = src ? inkOf(src.slice(4)) : ['var(--muted)', 'var(--disabled-foreground)']
  return (
    <i className={cn('photo', className)} style={{ background, color }} aria-hidden="true">
      <Icon size="52%" />
    </i>
  )
}
export const STATE = {
  draft: ['Bản nháp', 'warning'],
  live: ['Đang bán', 'success'],
  hidden: ['Đã ẩn', 'default'],
} as const
export const ListingBadge = ({ state }: { state?: WebListing['state'] }) =>
  state ? <Badge variant={STATE[state][1]}>{STATE[state][0]}</Badge> : <Badge variant="info">Chưa đăng</Badge>

/** Những gì còn thiếu để đăng được lên web, theo từng ô. */
export const gapsIn = (l: WebListing) => ({
  title: !l.title.trim() && 'Nhập tên hiển thị',
  price: !l.price && 'Nhập giá bán',
  photos: !l.photos.length && 'Thêm ít nhất một ảnh',
  text: !l.text.trim() && 'Viết vài dòng mô tả',
  variants: !l.variants.length && 'Chọn ít nhất một phân loại',
})
export const canPublish = (l: WebListing) => !Object.values(gapsIn(l)).some(Boolean)

/** Thu nhỏ ảnh trước khi lưu, vì mọi thứ nằm trong bộ nhớ của trình duyệt. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file),
    k = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height)),
    canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * k)
  canvas.height = Math.round(bitmap.height * k)
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.74)
}

const blank = (p: Product): WebListing => ({
  id: p.id,
  state: 'draft',
  title: p.name,
  text: '',
  price: p.price,
  photos: [],
  variants: p.variants.map((v) => v.id),
  date: dayAt(0),
})

/** Màu mà ảnh thứ `i` đang chụp; chuỗi rỗng là ảnh dùng chung cho mọi màu. */
const tintAt = (l: WebListing, i: number) =>
  l.photoColors?.[i] ?? (l.photos[i]?.startsWith('art:') ? l.photos[i].slice(4) : '')
/** Radix Select không nhận giá trị rỗng. */
const ANY = 'any'

/** Soạn trang bán trên web của shop, có xem trước bên cạnh. Bỏ trống `product` thì chọn một sản phẩm chưa đăng. */
export function ListingDialog({
  book,
  product,
  onClose,
  onSave,
}: {
  book: Book
  product?: string
  onClose: () => void
  onSave: (l: WebListing) => void
}) {
  const unlisted = book.products.filter((p) => !book.listings.some((l) => l.id === p.id))
  const start = book.products.find((p) => p.id === product) ?? unlisted[0] ?? book.products[0],
    saved = book.listings.find((l) => l.id === start.id)
  const app = useApp()
  const [p, setP] = useState(start)
  const [v, setV] = useState<WebListing>(saved ?? blank(start))
  const [side, setSide] = useState('edit')
  const [tried, setTried] = useState(false)
  const [broken, setBroken] = useState(false)
  const [hiding, setHiding] = useState(false)
  /** Màu đang xem ở khung xem trước. Bật tắt size của màu nào thì khung chuyển sang màu đó. */
  const [picked, setPicked] = useState('')
  const photosBox = useRef<HTMLDivElement>(null)
  const set = (patch: Partial<WebListing>) => setV({ ...v, ...patch })
  const colors = [...new Set(p.variants.map((x) => partsOf(x.name).color))],
    sizes = [...new Set(p.variants.flatMap((x) => partsOf(x.name).size ?? []))]
  const idOf = (color: string, size?: string) =>
    p.variants.find((x) => {
      const a = partsOf(x.name)
      return a.color === color && a.size === size
    })?.id
  const flip = (color: string, ids: string[], on: boolean) => {
    setPicked(color)
    set({ variants: p.variants.map((x) => x.id).filter((id) => (ids.includes(id) ? on : v.variants.includes(id))) })
  }
  /** Đổi thứ tự hoặc bỏ ảnh thì màu đã gán đi theo ảnh. */
  const setPhotos = (order: number[]) =>
    set({ photos: order.map((i) => v.photos[i]), photoColors: order.map((i) => tintAt(v, i)) })
  const others = (i: number) => v.photos.map((_, k) => k).filter((k) => k !== i)
  const web = book.sync['Web riêng'],
    all = levels(book)
  /** Lý do khách chưa mua được phân loại này; rỗng là còn hàng. */
  const whyOut = (id: string) => {
    const { free } = all[id]
    return free <= 0 ? 'Hết hàng trong kho' : free <= web.buffer ? `Còn ${free}, đang giữ lại không bán` : ''
  }
  const profit = Math.round(v.price * (1 - web.fee / 100)) - p.cost
  const errors = gapsIn(v)
  const missing = Object.values(errors).filter(Boolean) as string[]
  const save = (state: WebListing['state']) => {
    setTried(true)
    if (state === 'live' && missing.length) return setSide('edit')
    onSave({ ...v, title: v.title.trim() || p.name, text: v.text.trim(), state, date: dayAt(0) })
  }
  const upload = async (files: FileList | null) => {
    const room = [...(files ?? [])].slice(0, MAX_PHOTOS - v.photos.length),
      made = await Promise.allSettled(room.map(shrink))
    setBroken(made.some((m) => m.status === 'rejected'))
    setV((x) => ({
      ...x,
      photos: [...x.photos, ...made.flatMap((m) => (m.status === 'fulfilled' ? [m.value] : []))].slice(0, MAX_PHOTOS),
    }))
  }
  const hint = (text: string | false) => tried && text && <span className="text-meta text-danger">{text}</span>
  const live = saved?.state === 'live'
  const guard = useLeave(JSON.stringify(v) !== JSON.stringify(saved ?? blank(p)), onClose)
  return (
    <Dialog open onOpenChange={(o) => !o && guard.leave()}>
      <DialogContent
        app="page"
        className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(1000px,calc(100%-2rem))]"
        aria-describedby={undefined}
      >
        {app ? (
          <DialogTitle>{saved ? 'Sửa trang bán' : 'Đăng lên web'}</DialogTitle>
        ) : (
          <div className="flex items-center gap-3 border-b border-line py-5 pr-16 pl-6">
            <DialogTitle className="pr-0">{saved ? 'Sửa trang bán trên web' : 'Đăng lên web của shop'}</DialogTitle>
            {saved && <ListingBadge state={saved.state} />}
          </div>
        )}
        <Segmented className="listside" value={side} onValueChange={setSide}>
          <SegmentedItem value="edit">Soạn</SegmentedItem>
          <SegmentedItem value="view">Xem trước</SegmentedItem>
        </Segmented>
        <form
          noValidate
          className="listing"
          data-side={side}
          onSubmit={(e) => {
            e.preventDefault()
            save('live')
          }}
        >
          <div className="cols">
            <div className="edit">
              {!saved && (
                <div className="field">
                  <label className="text-sm font-medium" htmlFor="w-product">
                    Sản phẩm trong kho
                  </label>
                  <Select
                    value={p.id}
                    onValueChange={(id) => {
                      const next = book.products.find((x) => x.id === id)!
                      setP(next)
                      setV(blank(next))
                      setTried(false)
                      setPicked('')
                    }}
                  >
                    <SelectTrigger className="w-full" id="w-product">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(unlisted.length ? unlisted : [p]).map((x) => (
                        <SelectItem key={x.id} value={x.id}>
                          {x.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="field">
                <span className="text-sm font-medium">Ảnh, tối đa {MAX_PHOTOS}</span>
                <div className="photos" ref={photosBox}>
                  {v.photos.map((src, i) => (
                    <div key={src + i} data-main={i === 0 || undefined}>
                      <div className="shot">
                        <Photo src={src} p={p} />
                        {i === 0 ? (
                          <small>Ảnh chính</small>
                        ) : (
                          <button
                            type="button"
                            className="star"
                            aria-label={`Đặt ảnh ${i + 1} làm ảnh chính`}
                            title="Đặt làm ảnh chính"
                            onClick={() => {
                              setPhotos([i, ...others(i)])
                              // Nút sao vừa bấm biến mất, nên đưa focus về ảnh chính mới.
                              requestAnimationFrame(() =>
                                photosBox.current?.querySelector<HTMLElement>('.tint, input')?.focus(),
                              )
                            }}
                          >
                            <StarIcon size={12} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="remove"
                          aria-label={`Bỏ ảnh ${i + 1}`}
                          onClick={() => setPhotos(others(i))}
                        >
                          <XIcon size={12} weight="bold" />
                        </button>
                      </div>
                      {colors.length > 1 && (
                        <Select
                          value={tintAt(v, i) || ANY}
                          onValueChange={(c) =>
                            set({ photoColors: v.photos.map((_, k) => (k !== i ? tintAt(v, k) : c === ANY ? '' : c)) })
                          }
                        >
                          <SelectTrigger
                            size="sm"
                            className="tint w-full gap-1 px-2 text-xs *:data-[slot=select-value]:gap-1.5 [&>svg]:size-3 data-[size=sm]:h-7"
                            aria-label={`Màu trong ảnh ${i + 1}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={ANY}>Mọi màu</SelectItem>
                            {colors.map((c) => (
                              <SelectItem key={c} value={c}>
                                <i className="dot" style={{ background: inkOf(c)[0] }} />
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  ))}
                  {v.photos.length < MAX_PHOTOS && (
                    <label className="drop">
                      <UploadSimpleIcon size={18} />
                      Tải ảnh lên
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        onChange={(e) => {
                          void upload(e.target.files)
                          e.target.value = ''
                        }}
                      />
                    </label>
                  )}
                </div>
                {!v.photos.length && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="w-fit px-0"
                    onClick={() =>
                      set({ photos: colors.slice(0, MAX_PHOTOS).map((c) => `art:${c}`), photoColors: undefined })
                    }
                  >
                    <PaletteIcon size={14} />
                    Dùng ảnh minh hoạ theo màu
                  </Button>
                )}
                {v.photos.some((x) => x.startsWith('art:')) && (
                  <span className="text-meta text-muted-foreground">
                    Ảnh minh hoạ theo từng màu, có thể khác đôi chút so với hàng thật.
                  </span>
                )}
                {broken && (
                  <span className="text-meta text-danger">Có tệp không đọc được. Dùng ảnh JPG, PNG hoặc WebP.</span>
                )}
                {hint(errors.photos)}
              </div>
              <div className="field">
                <label className="text-sm font-medium" htmlFor="w-title">
                  Tên hiển thị
                </label>
                <Input
                  id="w-title"
                  maxLength={90}
                  autoComplete="off"
                  value={v.title}
                  onChange={(e) => set({ title: e.target.value })}
                />
                {hint(errors.title)}
              </div>
              <div className="two pricing">
                <MoneyField
                  id="w-price"
                  label="Giá trên web"
                  value={v.price}
                  onChange={(price) => set({ price })}
                  error={tried && errors.price}
                />
                <div className="field">
                  <span className="text-sm font-medium">Lãi mỗi {p.group === 'Giày' ? 'đôi' : 'cái'}</span>
                  <span className="gain" data-loss={profit < 0 || undefined}>
                    <b className="money">{dong(profit)}</b>
                    {v.price > 0 && <small>{Math.round((profit / v.price) * 100)}%</small>}
                  </span>
                </div>
              </div>
              <div className="field">
                <label className="text-sm font-medium" htmlFor="w-text">
                  Mô tả
                </label>
                <Textarea
                  id="w-text"
                  rows={4}
                  maxLength={600}
                  placeholder="Chất liệu, form dáng, cách chọn size"
                  value={v.text}
                  onChange={(e) => set({ text: e.target.value })}
                />
                {hint(errors.text)}
              </div>
              <fieldset className="field">
                <legend className="text-label">{sizes.length ? 'Màu và size bán trên web' : 'Màu bán trên web'}</legend>
                <p className="aside">
                  {sizes.length
                    ? 'Bấm vào từng size để bật/tắt trên web. Size hết hàng sẽ tự động làm mờ.'
                    : 'Bỏ chọn màu nào thì màu đó ẩn khỏi web.'}
                </p>
                {colors.map((c) => {
                  const ids = p.variants.filter((x) => partsOf(x.name).color === c).map((x) => x.id),
                    n = ids.filter((id) => v.variants.includes(id)).length
                  return (
                    <div key={c} className="pickrow">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={n === ids.length ? true : n ? 'indeterminate' : false}
                          onCheckedChange={(on) => flip(c, ids, !!on)}
                        />
                        <i className="dot" style={{ background: inkOf(c)[0] }} />
                        {c}
                        {!sizes.length && whyOut(ids[0]) && <span className="aside">{whyOut(ids[0])}</span>}
                      </label>
                      {sizes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {sizes.map((s) => {
                            const id = idOf(c, s)
                            if (!id) return null
                            const on = v.variants.includes(id),
                              out = whyOut(id)
                            return (
                              <button
                                key={s}
                                type="button"
                                className="size"
                                aria-pressed={on}
                                aria-label={[c, `size ${s}`, out].filter(Boolean).join(', ')}
                                data-out={out || undefined}
                                onClick={() => flip(c, [id], !on)}
                              >
                                {s}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
                {hint(errors.variants)}
              </fieldset>
              {/* Điện thoại: để xa nút Cập nhật ở đáy, tránh chạm nhầm. Vẫn hỏi lại trước khi ẩn. */}
              {live && app && (
                <Button variant="secondary" size="lg" type="button" className="h-12" onClick={() => setHiding(true)}>
                  Ẩn khỏi web
                </Button>
              )}
            </div>
            <div className="pane">
              <p className="aside">
                <EyeIcon size={14} />
                Xem trước trang web
              </p>
              <Preview key={p.id} book={book} product={p} listing={v} picked={picked} onPick={setPicked} />
            </div>
          </div>
          {guard.asking && (
            <div className="asking">
              <LeaveBar guard={guard} ask="Bỏ phần đang soạn?" stay="Soạn tiếp" />
            </div>
          )}
          <div data-actions="" className="actions" hidden={guard.asking}>
            {live && app ? null : live ? (
              <Button variant="ghost" size="lg" type="button" className="hide" onClick={() => setHiding(true)}>
                Ẩn khỏi web
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="lg"
                type="button"
                onClick={() => save(saved?.state === 'hidden' ? 'hidden' : 'draft')}
              >
                {saved?.state === 'hidden' ? 'Lưu, vẫn ẩn' : 'Lưu nháp'}
              </Button>
            )}
            {tried && missing.length > 0 && (
              <span className="left text-meta text-danger">Còn {missing.length} mục cần điền trước khi đăng</span>
            )}
            {/* Trên điện thoại trang đã có nút đóng. */}
            {!app && (
              <Button variant="outline" size="lg" type="button" className="ml-auto" onClick={guard.leave}>
                Huỷ
              </Button>
            )}
            <Button size="lg" type="submit">
              {live ? 'Cập nhật trên web' : 'Đăng lên web'}
            </Button>
          </div>
        </form>
        {hiding && (
          <Confirm
            title={`Ẩn ${saved?.title ?? p.name} khỏi web?`}
            text="Khách sẽ không thấy và không đặt được sản phẩm này trên web của shop. Trang đã soạn vẫn còn, bạn đăng lại lúc nào cũng được."
            action="Ẩn khỏi web"
            onClose={() => setHiding(false)}
            onConfirm={() => save('hidden')}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Trang sản phẩm như khách thấy trên web của shop. */
function Preview({
  book,
  product: p,
  listing: v,
  picked,
  onPick,
}: {
  book: Book
  product: Product
  listing: WebListing
  picked: string
  onPick: (color: string) => void
}) {
  const all = levels(book),
    { buffer } = book.sync['Web riêng'],
    shown = p.variants
      .filter((x) => v.variants.includes(x.id))
      .map((x) => ({ ...partsOf(x.name), left: Math.max(0, all[x.id].free - buffer) }))
  const colors = [...new Set(shown.map((x) => x.color))],
    [size, setSize] = useState(''),
    [seen, setSeen] = useState('')
  // Chưa ai chọn màu thì lấy màu của ảnh chính, để ảnh và tên màu luôn khớp nhau.
  const color = [picked, tintAt(v, 0)].find((c) => colors.includes(c)) ?? colors[0],
    mine = shown.filter((x) => x.color === color),
    choice = mine.length === 1 ? mine[0] : mine.find((x) => x.size === size)
  const at = [v.photos.indexOf(seen), v.photos.findIndex((_, i) => tintAt(v, i) === color), 0].find((i) => i >= 0)!
  const choose = (c: string) => {
    onPick(c)
    setSeen('')
  }
  return (
    <section className="preview" aria-label="Xem trước trang bán">
      <header>
        <b>Sân Nhà Sport</b>
        <span>Giày</span>
        <span>Áo</span>
        <span>Quần</span>
      </header>
      <Photo src={v.photos[at]} p={p} className="main" />
      {v.photos.length > 1 && (
        <div className="thumbs">
          {v.photos.map((src, i) => (
            <button
              key={src + i}
              type="button"
              aria-label={`Xem ảnh ${i + 1}`}
              aria-pressed={i === at}
              onClick={() => setSeen(src)}
            >
              <Photo src={src} p={p} />
            </button>
          ))}
        </div>
      )}
      <div className="body">
        <small>{p.brand}</small>
        <h3>{v.title || 'Chưa có tên'}</h3>
        <div className="money text-heading">{dong(v.price)}</div>
        {colors.length > 0 && (
          <div>
            <p>Màu: {color}</p>
            <div className="flex gap-2">
              {colors.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="dot big"
                  style={{ background: inkOf(c)[0] }}
                  aria-label={c}
                  aria-pressed={c === color}
                  onClick={() => choose(c)}
                />
              ))}
            </div>
          </div>
        )}
        {mine.some((x) => x.size) && (
          <div>
            <p>Size</p>
            <div className="flex flex-wrap gap-1.5">
              {mine.map((x) => (
                <button
                  key={x.size}
                  type="button"
                  className="chip"
                  disabled={!x.left}
                  aria-pressed={x === choice}
                  onClick={() => setSize(x.size)}
                >
                  {x.size}
                </button>
              ))}
            </div>
          </div>
        )}
        <span className="buy">{choice && !choice.left ? 'Hết hàng' : 'Thêm vào giỏ'}</span>
        {choice && choice.left > 0 && choice.left <= 3 && <p>Chỉ còn {choice.left}</p>}
        <p className="whitespace-pre-line">{v.text || 'Chưa có mô tả.'}</p>
      </div>
    </section>
  )
}
