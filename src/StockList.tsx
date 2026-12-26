import { type ReactNode, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Cell as ListCell, Chips, ListGroup, Sheet, useApp } from '@/components/mobile'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { ArrowsClockwiseIcon, CaretDownIcon, CheckCircleIcon } from '@phosphor-icons/react'
import { ChannelIcon } from './Channels'
import { Thumb } from './Products'
import { type Gap, ONLINE, type Online, lostTodo, onSale, partsOf } from './channels'
import type { Book } from './data'
import { type Channel, type Levels, type Product, findVariant, levels, unitOf } from './shop'

const labelOf = (text: string) => {
  const { color, size } = partsOf(text)
  return size ? `${color}, size ${size}` : color
}
const capital = (text: string) => text[0].toUpperCase() + text.slice(1)
const freeOf = (all: Levels, id: string) => Math.max(0, all[id]?.free ?? 0)

type Tone = 'danger' | 'warning'
type Issue = { key: string; tone: Tone; text: string; where: string; details: string[] }
type Entry = { p: Product; free: number; issues: Issue[]; drift: Online[] }

/** Ba kiểu lệch của một sản phẩm trên một kênh: hiện quá số còn bán được, lấn vào phần giữ lại, và hiện thiếu. */
function issuesOf(p: Product, c: Online, gaps: Gap[], all: Levels): Issue[] {
  const mine = gaps.filter((g) => p.variants.some((v) => v.id === g.variant)),
    nameOf = (g: Gap) => labelOf(p.variants.find((v) => v.id === g.variant)!.name),
    unit = unitOf(p.group)
  const issue = (
    kind: string,
    tone: Tone,
    list: Gap[],
    text: (list: Gap[]) => string,
    detail: (g: Gap) => string,
  ): Issue[] =>
    list.length
      ? [
          {
            key: `${c}-${kind}`,
            tone,
            text: text(list),
            where: list.length > 1 ? `${list.length} phân loại` : nameOf(list[0]),
            details: list.map((g) => `${nameOf(g)}: ${detail(g)}`),
          },
        ]
      : []
  return [
    ...issue(
      'over',
      'danger',
      mine.filter((g) => g.over),
      (list) => `${c} hiện dư ${list.reduce((s, g) => s + g.shown - freeOf(all, g.variant), 0)} ${unit}`,
      (g) => `hiện ${g.shown}, ${freeOf(all, g.variant) ? `còn ${freeOf(all, g.variant)}` : 'đã hết'}`,
    ),
    ...issue(
      'buffer',
      'warning',
      mine.filter((g) => !g.over && g.shown > g.right),
      () => `${c} hiện cao hơn mức nên bán`,
      (g) => `hiện ${g.shown}, nên hiện ${g.right}`,
    ),
    ...issue(
      'under',
      'warning',
      mine.filter((g) => g.shown < g.right),
      (list) => `${c} hiện thiếu ${list.reduce((s, g) => s + g.right - g.shown, 0)} ${unit}`,
      (g) => `hiện ${g.shown}, nên hiện ${g.right}`,
    ),
  ]
}

function entriesOf(book: Book, gaps: Record<Online, Gap[]>, all: Levels): Entry[] {
  const lost = lostTodo(book)
  const rank = (e: Entry) => (e.issues.some((x) => x.tone === 'danger') ? 0 : e.issues.length ? 1 : 2)
  return book.products
    .map((p) => {
      const has = (id: string) => p.variants.some((v) => v.id === id)
      return {
        p,
        free: p.variants.reduce((s, v) => s + freeOf(all, v.id), 0),
        drift: ONLINE.filter((c) => gaps[c].some((g) => has(g.variant))),
        issues: [
          ...ONLINE.flatMap((c) => issuesOf(p, c, gaps[c], all)),
          // Sàn cần tắt hoặc bật bằng tay thì đồng bộ không sửa được, việc đó nằm ở khung phía trên.
          ...lost
            .filter((x) => has(x.variant))
            .map((x) => ({
              key: `${x.channel}-lost-${x.variant}`,
              tone: 'warning' as const,
              text: `${x.channel} cần ${x.turnOff ? 'tắt' : 'bật lại'} một phân loại`,
              where: '',
              details: [
                `${labelOf(findVariant(book, x.variant).variant.name)}: xem mục Hàng báo không tìm thấy ở đầu trang`,
              ],
            })),
        ],
      }
    })
    .sort((a, b) => rank(a) - rank(b))
}

type Props = {
  book: Book
  gaps: Record<Online, Gap[]>
  onOpen: (id: string) => void
  /** đồng bộ một sản phẩm, hoặc mọi sản phẩm đang lệch khi không truyền gì */ onSync: (p?: Product) => void
}

/** Mỗi sản phẩm một con số còn bán được và một câu nói kênh nào hiện sai. Số từng kênh chỉ hiện khi mở dòng ra. */
export function StockList({ book, gaps, onOpen, onSync }: Props) {
  const [show, setShow] = useState('todo'),
    [opened, setOpened] = useState<string | null>(null),
    heading = useRef<HTMLHeadingElement>(null)
  const app = useApp()
  const all = levels(book),
    entries = entriesOf(book, gaps, all),
    todo = entries.filter((e) => e.issues.length),
    drifted = entries.filter((e) => e.drift.length).length,
    rows = show === 'todo' ? todo : entries
  /** Dòng vừa đồng bộ có thể biến mất, nên đưa con trỏ bàn phím về tiêu đề. */
  const sync = (p?: Product) => {
    onSync(p)
    heading.current?.focus({ preventScroll: true })
  }
  const done = (
    <div className="stockdone">
      <CheckCircleIcon size={24} weight="fill" />
      <p>Mọi kênh đang hiện đúng số tồn</p>
      <Button variant="ghost" size="sm" onClick={() => setShow('all')}>
        Xem tất cả sản phẩm
      </Button>
    </div>
  )
  const picked = entries.find((e) => e.p.id === opened)
  if (app)
    return (
      <section className="tile" aria-labelledby="stock-title">
        <header>
          <h2 id="stock-title" ref={heading} tabIndex={-1} className="outline-none">
            Tồn trên các kênh
          </h2>
          {drifted > 1 && (
            <Button className="h-11" onClick={() => sync()}>
              Đồng bộ cả {drifted}
            </Button>
          )}
        </header>
        <div className="my-3">
          <Chips
            label="Lọc sản phẩm"
            items={[
              { id: 'todo', label: 'Cần xử lý', count: todo.length },
              { id: 'all', label: 'Tất cả', count: entries.length },
            ]}
            value={show}
            onChange={setShow}
          />
        </div>
        {rows.length ? (
          <ListGroup>
            {rows.map(({ p, free, issues }) => (
              <ListCell
                key={p.id}
                media={<Thumb p={p} />}
                title={p.name}
                note={
                  issues.length ? (
                    <span className={issues[0].tone === 'danger' ? 'text-danger' : 'text-warning'}>
                      {issues[0].text}
                      {issues.length > 1 && ` và ${issues.length - 1} lỗi khác`}
                    </span>
                  ) : (
                    <span>Các kênh đều ổn</span>
                  )
                }
                foot={`Còn bán được ${free}`}
                chevron
                onPress={() => setOpened(p.id)}
              />
            ))}
          </ListGroup>
        ) : (
          done
        )}
        {picked && (
          <Sheet title={picked.p.name} onClose={() => setOpened(null)}>
            {picked.issues.map((x) => (
              <div key={x.key} className="mb-3">
                <p className={cn('font-medium', x.tone === 'danger' ? 'text-danger' : 'text-warning')}>{x.text}</p>
                {x.details.map((d) => (
                  <p key={d} className="text-meta text-muted-foreground">
                    {d}
                  </p>
                ))}
              </div>
            ))}
            <div className="stock">
              <ChannelNumbers entry={picked} book={book} all={all} gaps={gaps} />
            </div>
            <div data-actions="" className="flex gap-3">
              <Button
                variant="secondary"
                onClick={() => {
                  setOpened(null)
                  onOpen(picked.p.id)
                }}
              >
                Xem sản phẩm
              </Button>
              {picked.drift.length > 0 && (
                <Button
                  onClick={() => {
                    setOpened(null)
                    sync(picked.p)
                  }}
                >
                  Đồng bộ
                </Button>
              )}
            </div>
          </Sheet>
        )}
      </section>
    )
  return (
    <section className="mt-10" aria-labelledby="stock-title">
      <h2 id="stock-title" ref={heading} tabIndex={-1} className="text-heading outline-none">
        Tồn trên các kênh
      </h2>
      <p className="mb-4 text-meta text-muted-foreground">
        Kênh hiện dư là khách có thể đặt trúng hàng đã hết. Bấm vào sản phẩm để xem số ở từng kênh.
      </p>
      <div className="stockbar">
        <Segmented className="w-fit" value={show} onValueChange={setShow} aria-label="Lọc sản phẩm">
          <SegmentedItem value="todo" className="px-3">
            Cần xử lý<span className="count ml-0">{todo.length}</span>
          </SegmentedItem>
          <SegmentedItem value="all" className="px-3">
            Tất cả<span className="count ml-0">{entries.length}</span>
          </SegmentedItem>
        </Segmented>
        {drifted > 0 && (
          <Button className="max-[860px]:h-10" onClick={() => sync()}>
            <ArrowsClockwiseIcon size={16} />
            {drifted > 1 ? `Đồng bộ cả ${drifted}` : 'Đồng bộ 1 sản phẩm'}
          </Button>
        )}
      </div>
      {rows.length ? (
        <ul className="stock">
          {rows.map((e) => (
            <StockRow
              key={e.p.id}
              entry={e}
              book={book}
              all={all}
              gaps={gaps}
              open={opened === e.p.id}
              onToggle={() => setOpened(opened === e.p.id ? null : e.p.id)}
              onOpen={() => onOpen(e.p.id)}
              onSync={() => sync(e.p)}
            />
          ))}
        </ul>
      ) : (
        done
      )}
    </section>
  )
}

/** Số đang hiện ở từng kênh của một sản phẩm. */
const ChannelNumbers = ({
  entry: { p, free },
  book,
  all,
  gaps,
}: {
  entry: Entry
  book: Book
  all: Levels
  gaps: Record<Online, Gap[]>
}) => (
  <dl>
    <Cell c="Cửa hàng" n={onSale(book, 'Cửa hàng', p, all)}>
      Đang bày
    </Cell>
    {ONLINE.map((c) => {
      const n = onSale(book, c, p, all),
        own = issuesOf(p, c, gaps[c], all),
        kept = free - (n ?? 0)
      return (
        <Cell key={c} c={c} n={n} tone={own[0]?.tone}>
          {n === null
            ? 'Chưa bán'
            : own.length
              ? own.map((x) => `${capital(x.text.replace(`${c} hiện `, ''))} ở ${x.where}`).join('. ')
              : kept > 0
                ? `Ổn, giữ lại ${kept}`
                : 'Ổn'}
        </Cell>
      )
    })}
  </dl>
)

function StockRow({
  entry,
  book,
  all,
  gaps,
  open,
  onToggle,
  onOpen,
  onSync,
}: {
  entry: Entry
  book: Book
  all: Levels
  gaps: Record<Online, Gap[]>
  open: boolean
  onToggle: () => void
  onOpen: () => void
  onSync: () => void
}) {
  const { p, free, issues, drift } = entry
  const absent = ONLINE.filter((c) => onSale(book, c, p, all) === null),
    detail = `stock-${p.id}`
  return (
    <li data-open={open ? '' : undefined}>
      <div className="line">
        <Thumb p={p} />
        <div className="what">
          <button aria-expanded={open} aria-controls={open ? detail : undefined} onClick={onToggle}>
            {p.name}
          </button>
          <p>
            Còn bán được <b>{free}</b>
          </p>
        </div>
        <div className="say">
          {issues.map((x) => (
            <div key={x.key}>
              <p className={cn('font-medium', x.tone === 'danger' ? 'text-danger' : 'text-warning')}>{x.text}</p>
              {x.details.slice(0, 2).map((d) => (
                <small key={d}>{d}</small>
              ))}
              {x.details.length > 2 && <small>và {x.details.length - 2} phân loại khác</small>}
            </div>
          ))}
          {!issues.length && (
            <div>
              {absent.length === ONLINE.length ? (
                <p className="text-muted-foreground">Chỉ bán tại cửa hàng</p>
              ) : (
                <>
                  <p className="text-badge-success-text">Các kênh đều ổn</p>
                  {absent.length > 0 && <small>Chưa bán trên {absent.join(', ')}</small>}
                </>
              )}
            </div>
          )}
        </div>
        {drift.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="act max-[860px]:h-10"
            aria-label={`Đồng bộ ${p.name}`}
            onClick={onSync}
          >
            <ArrowsClockwiseIcon size={14} />
            Đồng bộ
          </Button>
        )}
        <CaretDownIcon className="caret" size={16} aria-hidden="true" />
      </div>
      {open && (
        <div id={detail} className="each">
          <ChannelNumbers entry={entry} book={book} all={all} gaps={gaps} />
          <Button variant="link" size="sm" className="px-0" onClick={onOpen}>
            Xem sản phẩm và từng phân loại
          </Button>
        </div>
      )}
    </li>
  )
}

const Cell = ({ c, n, tone, children }: { c: Channel; n: number | null; tone?: Tone; children: ReactNode }) => (
  <div>
    <dt>
      <ChannelIcon c={c} size={16} />
      {c}
    </dt>
    <dd>
      <b>{n ?? '-'}</b>
      <small className={tone === 'danger' ? 'text-danger' : tone && 'text-warning'}>{children}</small>
    </dd>
  </div>
)
