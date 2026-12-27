import { Fragment, type ReactNode, useState } from 'react'
import { cn, matches } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Progress } from '@/components/ui/progress'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Cell, Dash, ListEmpty, ListGroup, ScreenHead, useApp } from '@/components/mobile'
import { DownloadSimpleIcon, MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import { Chart } from './Chart'
import { saveCsv } from './csv'
import { SOURCE, sourceText, sourcesOf } from './source'
import {
  type Book,
  type Item,
  type Kind,
  type Move,
  type Source,
  AGES,
  CATEGORIES,
  DAYS,
  SAFE,
  ageOf,
  balance,
  byDate,
  dayAt,
  dayLabel,
  dong,
  dueSoon,
  forecast,
  heldItems,
  inForecast,
  isDebt,
  lowestDay,
  millions,
  moveItem,
  net,
  offsetOf,
  shortDate,
  signedDong,
  signedMillions,
  slotOf,
  suggestFixes,
  sum,
} from './data'
import { Toggle } from '@/components/ui/toggle'

type ViewProps = { book: Book; openId: string | null; onOpen: (id: string) => void }

/** Số tiền có dấu trên điện thoại, ghi đủ. Quy ước màu: dương xanh lá, âm đỏ, bằng 0 màu chữ thường. */
export const SignedMoney = ({ n }: { n: number }) => (
  <span className="money m-money" data-sign={Math.sign(n)}>
    {signedDong(n)}
  </span>
)
export const Money = ({ t }: { t: Item }) =>
  useApp() ? (
    <SignedMoney n={t.kind === 'in' ? t.amount : -t.amount} />
  ) : (
    <span className={cn('money font-semibold', t.kind === 'in' ? 'text-brand' : '')}>
      {t.kind === 'in' ? '+' : '−'}
      {millions(t.amount)}
    </span>
  )

/** Câu tiêu đề chia theo mức quan trọng: 1 con số hoặc tên cần chú ý, 2 việc cần làm hay tình trạng, 3 đối tượng, 4 từ nối. */
export type Phrase = [level: 1 | 2 | 3 | 4, text: string][]
export const Weighted = ({ parts }: { parts: Phrase }) => (
  <span className="weighted">
    {parts.map(([level, text], i) => (
      <Fragment key={i}>
        {i > 0 && ' '}
        <span data-level={level} data-number={level === 1 && /\d/.test(text) ? '' : undefined}>
          {text}
        </span>
      </Fragment>
    ))}
  </span>
)

export const PageHead = ({
  title,
  note,
  end,
}: {
  title: string | Phrase
  note?: string
  /** nhãn hoặc nút nhỏ ở góc phải đầu màn */ end?: ReactNode
}) => {
  const app = useApp(),
    text = typeof title === 'string' ? title : <Weighted parts={title} />
  if (app) return <ScreenHead title={text} note={note} end={end} />
  const head = (
    <>
      <h1 className="text-title text-balance whitespace-pre-line">{text}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{note}</p>
    </>
  )
  return end ? (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div className="min-w-0">{head}</div>
      {end}
    </div>
  ) : (
    <div className="mb-6">{head}</div>
  )
}

export const Stats = ({
  items,
}: {
  items: [label: string, value: string, alert?: boolean, /** chú thích dưới số */ note?: ReactNode][]
}) => (
  <div className="stats">
    {items.map(([k, v, alert, note]) => (
      <div key={k}>
        <div className="text-meta text-muted-foreground">{k}</div>
        <div className={cn('money text-figure', alert ? 'text-danger' : '')}>{v}</div>
        {note && <div className="statnote mt-0.5 text-meta text-muted-foreground">{note}</div>}
      </div>
    ))}
  </div>
)

/** Dòng bảng bấm được cả dòng; nút trong ô đầu dành cho bàn phím. */
export const Row = ({
  t,
  openId,
  onOpen,
  className,
  children,
}: { t: { id: string }; className?: string; children: ReactNode } & Omit<ViewProps, 'book'>) => (
  <TableRow
    className={cn('row', className)}
    data-id={t.id}
    data-open={openId === t.id ? '' : undefined}
    onClick={() => onOpen(t.id)}
  >
    {children}
  </TableRow>
)
export const Name = ({ t, children }: { t: { name: string }; children?: ReactNode }) => (
  <TableHead scope="row" className="h-auto py-3 whitespace-normal">
    <Button variant="inline" size="inline" className="rowbtn">
      {t.name}
    </Button>
    {children}
  </TableHead>
)

type ForecastProps = ViewProps & {
  preview: Move | null
  setPreview: (m: Move | null) => void
  onMove: (m: Move) => void
}

export function ForecastView({ book, preview, setPreview, onMove, openId, onOpen }: ForecastProps) {
  const app = useApp()
  const fixes = suggestFixes(book),
    trying = preview && fixes.find((f) => f.id === preview.id && f.offset === preview.offset)
  // Đang thử một cách xử lý thì câu đầu trang, các con số và danh sách cùng nói về bản thử.
  const draft = trying ? moveItem(book, trying) : book
  const curve = forecast(draft),
    low = lowestDay(curve),
    value = curve[low],
    now = Math.min(...forecast(book)),
    date = shortDate(dayAt(low)),
    was = trying && book.items.find((t) => t.id === trying.id)?.date
  const live = inForecast(draft.items),
    soon = live.filter((t) => slotOf(t) <= 14 || t.id === trying?.id).sort(byDate)
  const waiting = book.items.filter((t) => !t.done && t.kind === 'in')
  const held = heldItems(book),
    plans = waiting.filter((t) => t.from),
    owed = waiting.filter((t) => !t.settle && !t.from)
  const channels = Object.entries(Object.groupBy(held, (t) => t.category))
    .map(([name, list]) => ({ name, list: list!.sort(byDate), total: sum(list!) }))
    .sort((a, b) => b.total - a.total)
  const danger = value < SAFE
  const title: string | Phrase = !danger
    ? 'Quỹ đủ dùng trong 30 ngày tới'
    : [
        [2, `Ngày ${date}`],
        [3, 'quỹ'],
        [4, value < 0 ? 'sẽ thiếu' : 'chỉ còn'],
        [1, millions(Math.abs(value))],
      ]
  const note = danger
    ? `Mức an toàn của shop là ${millions(SAFE)}. Bạn còn ${low} ngày để xoay xở.`
    : `Lúc thấp nhất là ${date}, quỹ vẫn còn ${millions(value)}, trên mức an toàn ${millions(SAFE)}.`

  /** Ngày hẹn của một dòng. Dòng đang thử dời thì gạch ngày cũ, ghi ngày mới. */
  const when = (t: Item) =>
    t.id === trying?.id && was ? (
      <span className="moved">
        <s>{shortDate(was)}</s> <b>{shortDate(t.date)}</b>
      </span>
    ) : (
      shortDate(t.date)
    )

  return (
    <Dash>
      <PageHead title={title} note={note} end={trying && <Badge variant="info">Bản xem trước</Badge>} />
      <Card className="copies block p-6 shadow-(--copies)">
        <div className="split">
          <div>
            <div className="text-meta text-muted-foreground">Quỹ hôm nay</div>
            <div className="money text-display">{millions(balance(book))}</div>
            <dl className="facts">
              <dt>Sẽ vào</dt>
              <dd className="money">+{millions(sum(live.filter((t) => t.kind === 'in')))}</dd>
              <dt>Sẽ ra</dt>
              <dd className="money">−{millions(sum(live.filter((t) => t.kind === 'out')))}</dd>
              <dt>Sau 30 ngày</dt>
              <dd className="money">{millions(curve[DAYS])}</dd>
            </dl>
          </div>
          <div className="view min-w-0">
            <div className="legend">
              <span>
                <i style={{ background: 'var(--chart-in)' }} />
                Tiền vào
              </span>
              <span>
                <i style={{ background: 'var(--chart-out)' }} />
                Tiền ra
              </span>
              <span>
                <i style={{ height: 0, width: 16, borderRadius: 0, borderTop: '1px dashed var(--chart-limit)' }} />
                Mức an toàn {millions(SAFE)}
              </span>
            </div>
            <Chart book={book} preview={preview} onPreview={setPreview} onMove={onMove} onOpen={onOpen} />
            {trying ? (
              <div className="flex mt-3 items-center gap-3 flex-wrap">
                <div className="flex-[1_1_240px]">
                  <span className="text-sm">
                    Mức thấp nhất đổi từ {millions(now)} thành <b>{millions(trying.low)}</b>. Đường nét đứt là dự báo
                    cũ. Chưa có gì thay đổi cho tới khi bạn bấm Áp dụng.
                  </span>
                </div>
                <Button size="lg" onClick={() => onMove(trying)}>
                  Áp dụng
                </Button>
                <Button variant="secondary" size="lg" onClick={() => setPreview(null)}>
                  Bỏ thử
                </Button>
              </div>
            ) : (
              <p className="mt-3 text-meta text-muted-foreground">
                {app
                  ? 'Chạm vào một cột để xem khoản ngày đó và dời ngày.'
                  : 'Kéo một cột sang trái hoặc phải để dời ngày. Bấm vào cột để xem chi tiết.'}
              </p>
            )}
          </div>
          {fixes.length > 0 && (
            <div>
              <h2 className="mb-3 text-subhead">Thử một cách xử lý</h2>
              {fixes.map((f) => {
                const on = preview?.id === f.id
                return (
                  <Toggle
                    variant="outline"
                    className="fix mt-2.5 block h-auto w-full rounded-lg px-3 py-3 text-left whitespace-normal hover:text-foreground data-[state=on]:bg-highlight"
                    key={f.id}
                    pressed={on}
                    onPressedChange={() => setPreview(on ? null : { id: f.id, offset: f.offset })}
                  >
                    <div className="text-sm font-medium">{f.title}</div>
                    <div className="mt-1 text-meta text-muted-foreground">{f.reason}</div>
                  </Toggle>
                )
              })}
            </div>
          )}
        </div>
      </Card>
      <div className="pair">
        <section>
          <div className="flex mb-3 items-baseline justify-between">
            <h2 className="text-heading">14 ngày tới</h2>
            <span className="text-meta text-muted-foreground">{soon.length} khoản</span>
          </div>
          {soon.length && app ? (
            <ListGroup>
              {soon.map((t) => (
                <Cell
                  key={t.id}
                  title={t.name}
                  value={<Money t={t} />}
                  note={
                    <span>
                      {when(t)}, {t.category}
                    </span>
                  }
                  onPress={() => onOpen(t.id)}
                />
              ))}
            </ListGroup>
          ) : soon.length ? (
            <Table>
              <TableBody>
                {soon.map((t) => (
                  <Row
                    key={t.id}
                    t={t}
                    openId={openId}
                    onOpen={onOpen}
                    className={t.id === trying?.id ? 'bg-highlight' : undefined}
                  >
                    <TableCell className="w-18">
                      <span className="text-muted-foreground">{when(t)}</span>
                    </TableCell>
                    <Name t={t} />
                    <TableCell className="text-right">
                      <Money t={t} />
                    </TableCell>
                  </Row>
                ))}
              </TableBody>
            </Table>
          ) : (
            <span className="text-muted-foreground">Không có khoản nào trong 14 ngày tới.</span>
          )}
        </section>
        <section id="tien-chua-ve" className="scroll-mt-6">
          <div className="flex mb-3 items-baseline justify-between">
            <h2 className="text-heading">Tiền chưa về túi</h2>
            <span className="money text-meta text-muted-foreground">{millions(sum(held))}</span>
          </div>
          <div className="flex flex-col gap-6">
            {channels.map((c) => {
              const late = c.list.filter((t) => offsetOf(t.date) < 0),
                next = c.list.find((t) => offsetOf(t.date) >= 0)
              return (
                <div className="text-sm" key={c.name}>
                  <div className="flex mb-2 justify-between">
                    <span>{c.name}</span>
                    <span className="money font-semibold">{millions(c.total)}</span>
                  </div>
                  <Progress value={(c.total / channels[0].total) * 100} aria-label={c.name} />
                  <div className="mt-2">
                    {late.length ? (
                      <span className="text-danger">{millions(sum(late))} quá hạn</span>
                    ) : (
                      <span className="text-muted-foreground">
                        Lần tới {shortDate(next!.date)}, {millions(next!.amount)}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
            {!channels.length && <span className="text-muted-foreground">Các kênh đã trả hết tiền hàng.</span>}
          </div>
          {owed.length + plans.length > 0 && (
            <dl className="facts full">
              {owed.length > 0 && (
                <>
                  <dt>Khách còn nợ</dt>
                  <dd className="money">{millions(sum(owed))}</dd>
                </>
              )}
              {plans.length > 0 && (
                <>
                  <dt>Dự kiến bán thêm</dt>
                  <dd className="money">{millions(sum(plans))}</dd>
                </>
              )}
            </dl>
          )}
        </section>
      </div>
    </Dash>
  )
}

export const PERIODS: Record<string, string> = {
  all: 'Mọi ngày',
  7: '7 ngày qua',
  14: '14 ngày qua',
  30: '30 ngày qua',
}

/** Khoá số luôn đứng trước trong object, nên thứ tự hiển thị ghi riêng ở đây. */
export const PERIOD_CHIPS = ['all', '7', '14', '30'].map((id) => ({ id, label: PERIODS[id] }))

export function LedgerView({ book, openId, onOpen }: ViewProps) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const [category, setCategory] = useState('all')
  const [period, setPeriod] = useState('all')
  const [source, setSource] = useState('all')
  const splitOf = sourcesOf(book),
    inSource = (t: Item) => {
      const s = splitOf(t)
      return source === 'none' ? !s : !!s?.[source as Source]
    }
  const list = book.items
    .filter(
      (t) =>
        t.done &&
        (source === 'all' || inSource(t)) &&
        (kind === 'all' || t.kind === kind) &&
        (category === 'all' || t.category === category) &&
        (period === 'all' || offsetOf(t.date) > -Number(period)) &&
        matches(`${t.name} ${t.category}`, query),
    )
    .sort((a, b) => byDate(b, a))
  const days = Object.entries(Object.groupBy(list, (t) => t.date)) as [string, Item[]][]
  const total = (k: Kind) => millions(sum(list.filter((t) => t.kind === k)))
  const filtered = query || kind !== 'all' || category !== 'all' || period !== 'all' || source !== 'all'
  return (
    <>
      <PageHead title="Giao dịch" note={`${list.length} giao dịch${filtered ? ' khớp bộ lọc' : ' đã ghi sổ'}`} />
      <Stats
        items={[
          ['Chênh lệch', signedMillions(net(list))],
          ['Tiền vào', `+${total('in')}`],
          ['Tiền ra', `−${total('out')}`],
        ]}
      />
      <div className="filters">
        <InputGroup className="listfind">
          <InputGroupInput
            id="search"
            type="search"
            placeholder="Tìm nội dung, danh mục"
            aria-label="Tìm giao dịch"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <InputGroupAddon>
            <MagnifyingGlassIcon size={16} />
          </InputGroupAddon>
        </InputGroup>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger variant={period === 'all' ? 'default' : 'soft'} aria-label="Khoảng ngày">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {['all', '7', '14', '30'].map((k) => (
              <SelectItem key={k} value={k}>
                {PERIODS[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger variant={category === 'all' ? 'default' : 'soft'} aria-label="Danh mục">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi danh mục</SelectItem>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Tiền vào</SelectLabel>
              {CATEGORIES.in.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectGroup>
              <SelectLabel>Tiền ra</SelectLabel>
              {CATEGORIES.out.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select value={source} onValueChange={setSource}>
          <SelectTrigger variant={source === 'all' ? 'default' : 'soft'} aria-label="Tài khoản">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi tài khoản</SelectItem>
            <SelectSeparator />
            {Object.entries(SOURCE).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
            <SelectItem value="none">Chưa ghi nguồn tiền</SelectItem>
          </SelectContent>
        </Select>
        <Segmented className="w-fit" value={kind} onValueChange={setKind}>
          <SegmentedItem value="all">Tất cả</SegmentedItem>
          <SegmentedItem value="in">Thu</SegmentedItem>
          <SegmentedItem value="out">Chi</SegmentedItem>
        </Segmented>
        {filtered && (
          <Button
            variant="ghost"
            size="lg"
            className="mx-1 text-muted-foreground"
            onClick={() => {
              setQuery('')
              setKind('all')
              setCategory('all')
              setPeriod('all')
              setSource('all')
            }}
          >
            <XIcon size={16} />
            Xoá lọc
          </Button>
        )}
        <Button
          variant="secondary"
          size="lg"
          className="ml-auto"
          disabled={!list.length}
          onClick={() =>
            saveCsv(`so-giao-dich-${dayAt(0)}.csv`, [
              ['Ngày', 'Nội dung', 'Danh mục', 'Tài khoản', 'Số tiền'],
              ...list.map((t) => [
                t.date.split('-').reverse().join('/'),
                t.name,
                t.category,
                sourceText(splitOf(t)),
                t.kind === 'in' ? t.amount : -t.amount,
              ]),
            ])
          }
        >
          <DownloadSimpleIcon size={16} />
          Xuất file
        </Button>
      </div>
      {list.length ? (
        <Table className="ledger">
          <TableBody>
            {days.map(([date, items]) => (
              <Fragment key={date}>
                <TableRow className="day">
                  <TableHead scope="rowgroup" className="h-auto pt-5.5 pb-2 text-meta font-semibold text-foreground">
                    {dayLabel(date)}
                  </TableHead>
                  <TableCell className="wide" />
                  <TableCell className="wide" />
                  <TableCell className="money pt-5.5 pb-2 text-right text-meta text-muted-foreground">
                    {signedMillions(net(items))}
                  </TableCell>
                </TableRow>
                {items.map((t) => (
                  <Row key={t.id} t={t} openId={openId} onOpen={onOpen}>
                    <Name t={t} />
                    <TableCell className="wide">
                      <span className="text-muted-foreground">{t.category}</span>
                    </TableCell>
                    <TableCell className="wide">
                      <span className="text-muted-foreground">{sourceText(splitOf(t))}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Money t={t} />
                    </TableCell>
                  </Row>
                ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="my-6 text-muted-foreground">Không tìm thấy giao dịch. Thử từ khoá hoặc bộ lọc khác.</p>
      )}
    </>
  )
}

export function DebtView({
  book,
  openId,
  onOpen,
  kind,
  setKind,
}: ViewProps & { kind: Kind; setKind: (k: Kind) => void }) {
  const app = useApp()
  const [age, setAge] = useState<number | null>(null)
  // Tiền bán hàng dự kiến chưa phải là nợ của ai, nên đứng riêng và không cộng vào số phải thu.
  const open = book.items.filter((t) => isDebt(t) && t.kind === kind).sort(byDate),
    plans = kind === 'in' ? book.items.filter((t) => !t.done && t.from).sort(byDate) : []
  const isLate = (t: Item) => offsetOf(t.date) < 0
  const lateIn = book.items.filter((t) => isDebt(t) && t.kind === 'in' && isLate(t)),
    late = open.filter(isLate)
  const week = dueSoon(open)
  const parts: [string, string][] = [
    ['Tổng cộng', dong(sum(open))],
    ...(kind === 'in'
      ? ([
          ['Khách nợ', dong(sum(open.filter((t) => !t.settle)))],
          ['Sàn và kênh đang giữ', dong(sum(open.filter((t) => t.settle)))],
        ] as [string, string][])
      : []),
  ]
  const groups = AGES.map((label, i) => ({ label, total: sum(open.filter((t) => ageOf(t) === i)) }))
  const shown = age !== null && groups[age].total ? age : null
  const list = shown === null ? open : open.filter((t) => ageOf(t) === shown)
  return (
    <>
      <PageHead
        title={
          lateIn.length
            ? [
                [1, millions(sum(lateIn))],
                [4, 'đang'],
                [2, 'quá hạn thu'],
              ]
            : 'Không có khoản thu quá hạn'
        }
        note={
          lateIn.length
            ? 'Khoản thu quá hạn không được tính vào dự báo cho tới khi bạn hẹn lại ngày.'
            : 'Theo dõi khoản sắp thu, sắp trả và đánh dấu khi tiền đã chuyển.'
        }
      />
      <Tabs
        value={kind}
        onValueChange={(v) => {
          setKind(v as Kind)
          setAge(null)
        }}
      >
        <TabsList variant="line" className="mb-4">
          <TabsTrigger value="in">Phải thu</TabsTrigger>
          <TabsTrigger value="out">Phải trả</TabsTrigger>
        </TabsList>
        <TabsContent value={kind}>
          <h2 className="mb-3 text-subhead">{kind === 'in' ? 'Công nợ thực tế' : 'Còn phải trả'}</h2>
          {app ? (
            // Ba số đủ chín chữ số không đứng vừa một hàng trên điện thoại, nên xếp dọc như một phép cộng.
            <dl className="facts full debts">
              {parts.map(([label, value]) => (
                <Fragment key={label}>
                  <dt>{label}</dt>
                  <dd className="money">{value}</dd>
                </Fragment>
              ))}
            </dl>
          ) : (
            <Stats items={parts} />
          )}
          <p className="within">
            Trong tổng này,{' '}
            <span className={late.length ? 'text-danger' : undefined}>
              {late.length ? `${millions(sum(late))} đã quá hạn` : 'chưa có khoản nào quá hạn'}
            </span>{' '}
            và {millions(sum(week))} đến hạn trong 7 ngày tới.
          </p>
          {open.length > 0 && (
            <>
              <div className="ages" aria-hidden="true">
                {groups.map(
                  (g, i) => g.total > 0 && <i key={i} className={`age${i}`} style={{ flex: `${g.total} 0 0` }} />,
                )}
              </div>
              <div className="agekeys" role="group" aria-label="Lọc theo số ngày quá hạn">
                {groups.map((g, i) => (
                  <Toggle
                    key={i}
                    className="age block h-auto rounded-lg px-2.5 py-2 text-left font-normal hover:text-foreground"
                    disabled={!g.total}
                    pressed={shown === i}
                    onPressedChange={() => setAge(shown === i ? null : i)}
                  >
                    <span>
                      <i className={`age${i}`} />
                      {g.label}
                    </span>
                    <b className="money">{millions(g.total)}</b>
                  </Toggle>
                ))}
              </div>
            </>
          )}
          {app ? (
            list.length ? (
              <ListGroup title={shown === null ? `${list.length} khoản` : `${list.length} khoản, ${AGES[shown]}`}>
                {list.map((t) => (
                  <Cell
                    key={t.id}
                    title={t.name}
                    value={dong(t.amount)}
                    note={<span>{t.category}</span>}
                    noteEnd={
                      isLate(t) ? (
                        <Badge variant="danger">Quá {-offsetOf(t.date)} ngày</Badge>
                      ) : (
                        <span className="m-cell-note">Hẹn {shortDate(t.date)}</span>
                      )
                    }
                    foot={t.reminded && `Đã nhắc ${shortDate(t.reminded)}`}
                    onPress={() => onOpen(t.id)}
                  />
                ))}
              </ListGroup>
            ) : (
              <ListEmpty text="Không còn khoản nào." />
            )
          ) : list.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{kind === 'in' ? 'Thu từ' : 'Trả cho'}</TableHead>
                  <TableHead className="wide">Danh mục</TableHead>
                  <TableHead>Hẹn ngày</TableHead>
                  <TableHead className="text-right">Số tiền</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((t) => (
                  <Row key={t.id} t={t} openId={openId} onOpen={onOpen}>
                    <Name t={t}>
                      {t.reminded && (
                        <div className="text-meta text-muted-foreground">Đã nhắc {shortDate(t.reminded)}</div>
                      )}
                    </Name>
                    <TableCell className="wide">
                      <span className="text-muted-foreground">{t.category}</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-muted-foreground">{shortDate(t.date)}</span>
                        {isLate(t) && <Badge variant="danger">Quá {-offsetOf(t.date)} ngày</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="money font-semibold">{millions(t.amount)}</span>
                    </TableCell>
                  </Row>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-muted-foreground">Không còn khoản nào.</p>
          )}
          {plans.length > 0 && (
            <section className="mt-(--gap-section)">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-heading">Doanh thu dự kiến</h2>
                <span className="money text-figure">{millions(sum(plans))}</span>
              </div>
              <p className="mt-1 mb-3 text-meta text-muted-foreground">
                Tiền bán hàng shop đặt kế hoạch, chưa ai nợ. Chỉ dùng để dự báo quỹ, không tính vào công nợ.
              </p>
              {app ? (
                <ListGroup>
                  {plans.map((t) => (
                    <Cell
                      key={t.id}
                      title={t.name}
                      value={dong(t.amount)}
                      note={
                        <span>
                          Đến {shortDate(t.date)}, {t.category}
                        </span>
                      }
                      onPress={() => onOpen(t.id)}
                    />
                  ))}
                </ListGroup>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kế hoạch</TableHead>
                      <TableHead className="wide">Kênh</TableHead>
                      <TableHead>Đến ngày</TableHead>
                      <TableHead className="text-right">Còn lại</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {plans.map((t) => (
                      <Row key={t.id} t={t} openId={openId} onOpen={onOpen}>
                        <Name t={t} />
                        <TableCell className="wide">
                          <span className="text-muted-foreground">{t.category}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-muted-foreground">{shortDate(t.date)}</span>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="money font-semibold">{millions(t.amount)}</span>
                        </TableCell>
                      </Row>
                    ))}
                  </TableBody>
                </Table>
              )}
            </section>
          )}
        </TabsContent>
      </Tabs>
    </>
  )
}
