import { type Book, type Item, type Kind, balance, dayAt, setPlans, startedBy } from './data'
import { withSources } from './source'
import {
  type Market,
  type MarketListing,
  ONLINE,
  type Online,
  type WebListing,
  autoSync,
  gapsOf,
  push,
  setSync,
} from './channels'
import {
  CHANNELS,
  type Channel,
  type Customer,
  type Group,
  type Line,
  type Order,
  type Product,
  type Purchase,
  SETTLE,
  type Status,
  type StockMove,
  type Supplier,
  TEAM,
  minDeposit,
  WALK_IN,
  isOut,
  levels,
  netOf,
  totalOf,
  transitDays,
  sendBack,
} from './shop'
import { STAFF, type Shift, shiftTotals } from './store'

/** Số ngẫu nhiên lặp lại được, để dữ liệu mẫu luôn giống nhau. */
let seed = 0
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)]

/** Giá là số minh hoạ, tính bằng nghìn đồng. `web` là tình trạng trên web của shop, `on` là các sàn đang bán. */
type Row = {
  sku: string
  name: string
  brand: string
  group: Group
  cost: number
  price: number
  colors: string[]
  sizes: string[]
  weight: number
  stock: number
  web: WebListing['state'] | null
  on: Market[]
  text: string
}
const MEN = ['39', '40', '41', '42', '43'],
  WOMEN = ['36', '37', '38', '39'],
  TOP = ['S', 'M', 'L', 'XL'],
  ONE = ['Một cỡ'],
  BOTH: Market[] = ['Shopee', 'TikTok Shop']
const row = (
  sku: string,
  brand: string,
  name: string,
  group: Group,
  cost: number,
  price: number,
  colors: string[],
  sizes: string[],
  weight: number,
  stock: number,
  web: Row['web'],
  on: Market[],
  text: string,
): Row => ({ sku, brand, name, group, cost, price, colors, sizes, weight, stock, web, on, text })
const PRODUCTS: Row[] = [
  row(
    'VN-RUN',
    'Vunaro',
    'Giày chạy bộ Vunaro Daily Run',
    'Giày',
    2380,
    3690,
    ['Đen', 'Trắng'],
    MEN,
    5,
    6,
    'live',
    BOTH,
    'Giày chạy hằng ngày, đệm êm vừa phải, hợp với quãng 5 tới 15 km. Form ôm, chân bè nên tăng nửa size.',
  ),
  row(
    'VN-CRT',
    'Vunaro',
    'Giày Vunaro Court Low',
    'Giày',
    1980,
    2990,
    ['Trắng'],
    ['38', ...MEN],
    5,
    7,
    'live',
    BOTH,
    'Giày cổ thấp, da trơn, dễ phối đồ. Form rộng, nên giảm nửa size nếu chân thon.',
  ),
  row(
    'KD-RET',
    'Kandrel',
    'Giày Kandrel Retro Low',
    'Giày',
    1780,
    2700,
    ['Kem nâu', 'Đen'],
    ['37', '38', ...MEN],
    6,
    5,
    'live',
    BOTH,
    'Thân da, cổ thấp, đế cao su bền. Đi đúng size.',
  ),
  row(
    'KD-MAX',
    'Kandrel',
    'Giày chạy bộ Kandrel Soft Max',
    'Giày',
    2650,
    4200,
    ['Đen'],
    MEN,
    2,
    6,
    'live',
    ['Shopee'],
    'Đệm dày, đàn hồi tốt, hợp chạy nhẹ và đứng lâu.',
  ),
  row(
    'OZ-LIT',
    'Ozuvi',
    'Giày chạy bộ Ozuvi Lite',
    'Giày',
    2080,
    3290,
    ['Xanh mint', 'Hồng'],
    WOMEN,
    3,
    5,
    'live',
    ['TikTok Shop'],
    'Bản nữ, nhẹ và bám đường tốt khi trời mưa.',
  ),
  row(
    'HX-CLS',
    'Halvex',
    'Giày Halvex Classic',
    'Giày',
    1720,
    2690,
    ['Xanh dương', 'Trắng'],
    MEN,
    4,
    6,
    'live',
    BOTH,
    'Vải canvas, đi hằng ngày. Đi đúng size.',
  ),
  row(
    'TR-EZY',
    'Tirosa',
    'Giày chạy bộ Tirosa Easy',
    'Giày',
    1120,
    1790,
    ['Đỏ', 'Xanh ngọc'],
    MEN,
    6,
    6,
    'live',
    BOTH,
    'Mẫu dễ chọn cho người mới chạy, có đệm êm ở gót.',
  ),
  row(
    'VN-DRY',
    'Vunaro',
    'Áo chạy bộ Vunaro Dry',
    'Áo',
    510,
    850,
    ['Xanh ngọc', 'Đỏ', 'Xanh navy'],
    TOP,
    9,
    8,
    'live',
    BOTH,
    'Vải lưới thoáng, khô nhanh, có chi tiết phản quang.',
  ),
  row(
    'KD-TEE',
    'Kandrel',
    'Áo thun Kandrel Run Tee',
    'Áo',
    470,
    790,
    ['Cam đất', 'Xanh lá'],
    TOP,
    8,
    8,
    'live',
    BOTH,
    'Form vừa người, thấm hút tốt khi tập lâu.',
  ),
  row(
    'BR-GYM',
    'Brundo',
    'Áo tập Brundo Gym',
    'Áo',
    390,
    690,
    ['Xanh lá', 'Đỏ'],
    TOP,
    7,
    9,
    'live',
    BOTH,
    'Vải nhẹ, ít nhăn, hợp tập gym.',
  ),
  row(
    'KD-WND',
    'Kandrel',
    'Áo khoác gió Kandrel Wind',
    'Áo',
    980,
    1590,
    ['Đen'],
    TOP,
    2,
    6,
    'draft',
    ['Shopee'],
    'Chống gió, gấp gọn được vào túi.',
  ),
  row(
    'VN-SHO',
    'Vunaro',
    'Quần short Vunaro Run Short',
    'Quần',
    590,
    950,
    ['Đen', 'Xám'],
    TOP,
    6,
    7,
    'live',
    BOTH,
    'Dài 7 inch, có lót trong và túi khoá sau lưng.',
  ),
  row(
    'KD-JOG',
    'Kandrel',
    'Quần dài Kandrel Jogger',
    'Quần',
    740,
    1190,
    ['Đen'],
    TOP,
    4,
    9,
    'live',
    BOTH,
    'Ống côn, khoá kéo ở cổ chân.',
  ),
  row(
    'OZ-LEG',
    'Ozuvi',
    'Quần legging Ozuvi Flex',
    'Quần',
    540,
    890,
    ['Đen'],
    ['XS', 'S', 'M', 'L'],
    4,
    7,
    'hidden',
    ['TikTok Shop'],
    'Cạp cao, vải co giãn bốn chiều.',
  ),
  row(
    'VN-SOC',
    'Vunaro',
    'Vớ Vunaro Basic, 3 đôi',
    'Phụ kiện',
    215,
    390,
    ['Trắng', 'Đen'],
    ['M', 'L'],
    9,
    16,
    'live',
    BOTH,
    'Bộ 3 đôi, lót dày ở gót và mũi.',
  ),
  row(
    'KD-BAG',
    'Kandrel',
    'Balo Kandrel Daily',
    'Phụ kiện',
    520,
    850,
    ['Trắng', 'Xanh navy'],
    ONE,
    3,
    9,
    'draft',
    ['Shopee'],
    '',
  ),
  row('BR-CAP', 'Brundo', 'Nón Brundo Trucker', 'Phụ kiện', 360, 590, ['Đen', 'Trắng'], ONE, 3, 24, null, [], ''),
]
/** Vài phân loại cố ý hết, sắp hết, hoặc chỉ còn trong kho để thấy cảnh báo. */
const variantOf = (sku: string, name: string) => {
  const i = PRODUCTS.findIndex((p) => p.sku === sku),
    r = PRODUCTS[i]
  return `s${i}.${r.colors.flatMap((c) => r.sizes.map((s) => (s === 'Một cỡ' ? c : `${c}, ${s}`))).indexOf(name)}`
}
const EMPTY = [variantOf('KD-RET', 'Kem nâu, 41'), variantOf('VN-RUN', 'Đen, 42')]
const LOW = [
  variantOf('KD-RET', 'Kem nâu, 40'),
  variantOf('VN-CRT', 'Trắng, 42'),
  variantOf('TR-EZY', 'Đỏ, 41'),
  variantOf('VN-DRY', 'Xanh ngọc, L'),
  variantOf('KD-TEE', 'Cam đất, M'),
  variantOf('HX-CLS', 'Xanh dương, 42'),
]
const NOT_IN_STORE = [
  variantOf('TR-EZY', 'Đỏ, 40'),
  variantOf('VN-SHO', 'Đen, M'),
  variantOf('BR-GYM', 'Xanh lá, L'),
  variantOf('VN-CRT', 'Trắng, 40'),
]

const SURNAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Phan']
const NAMES = [
  'Ngọc Anh',
  'Minh Thư',
  'Thảo Vy',
  'Hoàng Long',
  'Bảo Trân',
  'Khánh Linh',
  'Quốc Bảo',
  'Mỹ Duyên',
  'Thanh Hà',
  'Nhật Nam',
  'Tuấn Kiệt',
  'Gia Hân',
  'Lan Chi',
  'Hải Đăng',
  'Tường Vi',
  'Đức Thịnh',
  'Kim Ngân',
  'Như Ý',
  'Đức Huy',
  'Hồng Nhung',
]
const PLACES = [
  'TP.HCM',
  'TP.HCM',
  'TP.HCM',
  'Hà Nội',
  'Hà Nội',
  'Đà Nẵng',
  'Cần Thơ',
  'Đồng Nai',
  'Lâm Đồng',
  'Huế',
  'Hải Phòng',
]

const SUPPLIERS: Supplier[] = [
  { id: 'n0', name: 'Kênh đại lý Vunaro', phone: '0900 000 101', supplies: 'Vunaro', terms: 30 },
  { id: 'n1', name: 'Kênh đại lý Kandrel', phone: '0900 000 102', supplies: 'Kandrel', terms: 30 },
  { id: 'n2', name: 'Phân phối Đông Nam Sport', phone: '0900 000 103', supplies: 'Ozuvi, Halvex, Tirosa', terms: 21 },
  { id: 'n3', name: 'Phân phối Bình Minh', phone: '0900 000 104', supplies: 'Brundo, vớ, nón, balo', terms: 14 },
  { id: 'n4', name: 'Bao bì An Khang', phone: '0900 000 105', supplies: 'Thùng carton, túi giấy', terms: 14 },
]

/** Số đơn trung bình mỗi ngày và tỉ lệ huỷ, hoàn của từng kênh. */
const PACE: Record<Channel, { orders: number; cancel: number; back: number }> = {
  'Cửa hàng': { orders: 2.5, cancel: 0, back: 0.02 },
  'Web riêng': { orders: 1.2, cancel: 0.03, back: 0.02 },
  Shopee: { orders: 3, cancel: 0.04, back: 0.04 },
  'TikTok Shop': { orders: 2.1, cancel: 0.06, back: 0.08 },
}
const FEES: Record<Online, number> = { 'Web riêng': 2, Shopee: 18, 'TikTok Shop': 19 }
/** Kỳ đối soát: đơn đặt trong khoảng ngày này thì tiền về ngày `paid`. */
const PERIODS: Record<Online, [from: number, to: number, paid: number][]> = {
  Shopee: [
    [-34, -25, -22],
    [-24, -18, -15],
    [-17, -11, -8],
    [-10, -4, -1],
    [-3, 0, 6],
  ],
  'TikTok Shop': [
    [-34, -26, -19],
    [-25, -18, -12],
    [-17, -11, -5],
    [-10, -5, 2],
    [-4, 0, 9],
  ],
  'Web riêng': [
    [-34, -24, -20],
    [-23, -16, -11],
    [-15, -9, -4],
    [-8, -3, 3],
    [-2, 0, 8],
  ],
}
type Money = [offset: number, kind: Kind, name: string, millions: number, category: string, supplierId?: string]
const PLANNED: Money[] = [
  [4, 'out', 'Quảng cáo đợt 1', 9, 'Quảng cáo'],
  [9, 'out', 'Lương nhân viên', 38, 'Lương'],
  [10, 'out', 'Thuê mặt bằng cửa hàng', 28, 'Mặt bằng & vận hành'],
  [10, 'out', 'Thuê kho', 8, 'Mặt bằng & vận hành'],
  [13, 'out', 'Thùng carton, túi giấy', 4.6, 'Mặt bằng & vận hành', 'n4'],
  [18, 'out', 'Quảng cáo đợt 2', 8, 'Quảng cáo'],
  [16, 'out', 'Phân phối Đông Nam Sport, đợt 2', 74, 'Nhập hàng', 'n2'],
  [27, 'out', 'Thuế tháng', 9.5, 'Thuế & phí'],
  [7, 'in', 'Cửa hàng, dự kiến tuần này', 30, 'Cửa hàng'],
  [14, 'in', 'Cửa hàng, dự kiến tuần sau', 30, 'Cửa hàng'],
  [21, 'in', 'Cửa hàng, dự kiến tuần thứ ba', 30, 'Cửa hàng'],
  [13, 'in', 'Shopee, kỳ dự kiến', 32, 'Shopee'],
  [20, 'in', 'Shopee, kỳ dự kiến', 32, 'Shopee'],
  [27, 'in', 'Shopee, kỳ dự kiến', 32, 'Shopee'],
  [16, 'in', 'TikTok Shop, kỳ dự kiến', 22, 'TikTok Shop'],
  [23, 'in', 'TikTok Shop, kỳ dự kiến', 22, 'TikTok Shop'],
  [15, 'in', 'Web riêng, kỳ dự kiến', 15, 'Web riêng'],
  [22, 'in', 'Web riêng, kỳ dự kiến', 15, 'Web riêng'],
]
const DONE: Money[] = [
  [0, 'out', 'Phí giao hàng hoả tốc', 0.3, 'Mặt bằng & vận hành'],
  [-1, 'out', 'Tem nhãn, túi giấy', 1.3, 'Mặt bằng & vận hành', 'n4'],
  [-2, 'out', 'Phí giao hàng tuần', 2.8, 'Mặt bằng & vận hành'],
  [-4, 'out', 'Điện, nước, internet', 4.2, 'Mặt bằng & vận hành'],
  [-5, 'out', 'Quảng cáo livestream', 7.5, 'Quảng cáo'],
  [-9, 'out', 'Phí giao hàng tuần', 2.6, 'Mặt bằng & vận hành'],
  [-10, 'out', 'Phân phối Bình Minh, vớ và nón', 24, 'Nhập hàng', 'n3'],
  [-13, 'out', 'Chụp ảnh sản phẩm', 5, 'Chi khác'],
  [-12, 'out', 'Phân phối Đông Nam Sport, đợt 1', 78, 'Nhập hàng', 'n2'],
  [-14, 'out', 'Kênh đại lý Vunaro, đợt 1', 104, 'Nhập hàng', 'n0'],
  [-20, 'out', 'Thuê mặt bằng cửa hàng', 28, 'Mặt bằng & vận hành'],
  [-20, 'out', 'Thuê kho', 8, 'Mặt bằng & vận hành'],
  [-21, 'out', 'Lương nhân viên', 38, 'Lương'],
  [-7, 'out', 'Kênh đại lý Kandrel, đợt 1', 118, 'Nhập hàng', 'n1'],
  [-25, 'out', 'Quảng cáo đợt 1', 8, 'Quảng cáo'],
  [-27, 'out', 'Thuế tháng', 9.2, 'Thuế & phí'],
]

/** Mẫu giày nhiều màu và size, để thử hộp chọn màu và size với một sản phẩm lớn. Màu và size viết theo thứ tự hiện ra. */
const WIDE = {
  sku: 'HX-STR',
  colors: ['Xanh lá', 'Trắng', 'Xanh dương', 'Xanh mint', 'Đỏ', 'Kem nâu'],
  sizes: Array.from({ length: 15 }, (_, i) => String(36 + i / 2)),
  /** [tồn bán được, trong đó ở cửa hàng], các loại còn lại là 3 và 2 */
  stock: {
    'Trắng, 36.5': [0, 0],
    'Trắng, 39.5': [2, 1],
    'Trắng, 41': [2, 2],
    'Trắng, 42.5': [0, 0],
    'Xanh lá, 38.5': [2, 1],
    'Xanh lá, 43': [5, 0],
    'Đỏ, 41': [0, 0],
  } as Record<string, [free: number, shop: number]>,
}
/** Thêm mẫu đó vào sổ, đứng đầu danh sách. Sổ đã lưu từ trước chưa có thì cũng được thêm. */
export function withWide(b: Book): Book {
  if (b.products.some((p) => p.sku === WIDE.sku)) return b
  const names = WIDE.colors.flatMap((c) => WIDE.sizes.map((s) => `${c}, ${s}`))
  const p: Product = {
    id: 'wide',
    sku: WIDE.sku,
    name: 'Giày Halvex Street',
    brand: 'Halvex',
    group: 'Giày',
    cost: 124e4,
    price: 189e4,
    min: 2,
    variants: names.map((name, k) => {
      const [opening, shop] = WIDE.stock[name] ?? [3, 2]
      return { id: `wide.${k}`, name, opening, shop }
    }),
  }
  return { ...b, products: [p, ...b.products] }
}

/** Màu cũ và màu mới của hàng mẫu, đổi theo bộ ảnh mới. Màu mới không được trùng một màu cũ của cùng sản phẩm. */
const RECOLOR: Record<string, Record<string, string>> = {
  'KD-RET': { 'Trắng đen': 'Kem nâu' },
  'OZ-LIT': { 'Xanh navy': 'Xanh mint' },
  'HX-CLS': { Xám: 'Xanh dương', 'Xanh navy': 'Trắng' },
  'TR-EZY': { Đen: 'Đỏ', 'Xanh navy': 'Xanh ngọc' },
  'VN-DRY': { Đen: 'Xanh ngọc', Trắng: 'Đỏ' },
  'KD-TEE': { Đen: 'Cam đất', 'Xanh rêu': 'Xanh lá' },
  'BR-GYM': { Xám: 'Xanh lá' },
  'KD-BAG': { Đen: 'Trắng' },
  'HX-STR': {
    Đen: 'Xanh lá',
    'Xanh navy': 'Xanh dương',
    'Xanh rêu': 'Xanh mint',
    'Xanh ngọc': 'Xanh mint',
    'Đỏ đô': 'Đỏ',
    'Vàng nghệ': 'Kem nâu',
  },
}
/** Màu có thêm trong bộ ảnh mới: các màu ban đầu, các màu thêm, tồn bán được và phần ở cửa hàng của mỗi size. */
const MORE: Record<string, { had: string[]; add: string[]; opening: number; shop: number }> = {
  'KD-WND': { had: ['Đen'], add: ['Xanh cổ vịt', 'Đỏ đô', 'Tím nhạt'], opening: 3, shop: 2 },
  'VN-SOC': { had: ['Trắng', 'Đen'], add: ['Hồng', 'Xanh mint'], opening: 9, shop: 5 },
  'KD-MAX': { had: ['Đen'], add: ['Trắng'], opening: 3, shop: 2 },
  'OZ-LIT': { had: ['Xanh mint', 'Hồng'], add: ['Xanh lá'], opening: 3, shop: 2 },
  'VN-SHO': { had: ['Đen', 'Xám'], add: ['Cam đỏ'], opening: 6, shop: 3 },
  'KD-JOG': { had: ['Đen'], add: ['Xám', 'Xanh navy'], opening: 4, shop: 2 },
  'KD-BAG': { had: ['Trắng', 'Xanh navy'], add: ['Xanh rêu'], opening: 9, shop: 4 },
}
const isSample = (p: Product) => /^(s\d{1,2}|wide)$/.test(p.id)
/** Đổi và thêm màu của hàng mẫu cho khớp ảnh. Sổ đã lưu từ trước cũng được đổi. Mã phân loại giữ nguyên nên đơn cũ không lệch. */
export function withColors(b: Book): Book {
  const renamed = (sku: string, name: string) => {
    const [color, ...rest] = name.split(', ')
    return [RECOLOR[sku]?.[color] ?? color, ...rest].join(', ')
  }
  const added: Record<string, { ids: string[]; had: string[]; colors: string[] }> = {},
    art = (c: string) => `art:${c}`
  const products = b.products.map((p) => {
    if (!isSample(p)) return p
    const variants = p.variants.map((v) => ({ ...v, name: renamed(p.sku, v.name) })),
      more = MORE[p.sku],
      colors = [...new Set(variants.map((v) => v.name.split(', ')[0]))]
    if (!more || colors.join() !== more.had.join()) return { ...p, variants }
    const sizes = [...new Set(variants.map((v) => v.name.split(', ')[1]))],
      extra = more.add.flatMap((c, i) =>
        sizes.map((s, k) => ({
          id: `${p.id}.m${i}${k}`,
          name: s ? `${c}, ${s}` : c,
          opening: more.opening,
          shop: more.shop,
        })),
      )
    added[p.id] = { ids: extra.map((v) => v.id), had: more.had, colors: more.add }
    return { ...p, variants: [...variants, ...extra] }
  })
  const skuOf = new Map(b.products.filter(isSample).map((p) => [p.id, p.sku]))
  const listings = b.listings.map((l) => {
    const sku = skuOf.get(l.id),
      more = added[l.id]
    if (!sku) return l
    const photos = l.photos.map((x) => (x.startsWith('art:') ? `art:${renamed(sku, x.slice(4))}` : x))
    return {
      ...l,
      photos: more ? [...(photos.length ? photos : more.had.map(art)), ...more.colors.map(art)].slice(0, 6) : photos,
      photoColors: l.photoColors?.map((c) => renamed(sku, c)),
      variants: more ? [...l.variants, ...more.ids] : l.variants,
    }
  })
  const next = { ...b, products, listings }
  if (!Object.keys(added).length) return next
  // Màu mới thêm coi như đã đồng bộ lên các kênh đang bán, để không báo lệch tồn giả.
  return ONLINE.reduce((book, c) => {
    const { pushed } = book.sync[c],
      fresh = gapsOf(book, c).filter((g) => /\.m\d+$/.test(g.variant) && pushed[g.variant] === undefined)
    return setSync(book, c, { pushed: { ...pushed, ...Object.fromEntries(fresh.map((g) => [g.variant, g.right])) } })
  }, next)
}

/** Danh mục nhỏ, bộ môn và giới tính của hàng mẫu, theo mã sản phẩm. */
const TRAITS: Record<string, Pick<Product, 'category' | 'sports' | 'gender'>> = {
  'HX-STR': { category: 'Giày thường ngày', sports: ['Đi hằng ngày'], gender: 'Cả hai' },
  'VN-RUN': { category: 'Giày chạy bộ', sports: ['Chạy bộ'], gender: 'Nam' },
  'VN-CRT': { category: 'Giày thường ngày', sports: ['Đi hằng ngày'], gender: 'Cả hai' },
  'KD-RET': { category: 'Giày thường ngày', sports: ['Đi hằng ngày'], gender: 'Cả hai' },
  'KD-MAX': { category: 'Giày chạy bộ', sports: ['Chạy bộ', 'Đi bộ'], gender: 'Nam' },
  'OZ-LIT': { category: 'Giày chạy bộ', sports: ['Chạy bộ'], gender: 'Nữ' },
  'HX-CLS': { category: 'Giày thường ngày', sports: ['Đi hằng ngày'], gender: 'Nam' },
  'TR-EZY': { category: 'Giày chạy bộ', sports: ['Chạy bộ', 'Đi bộ'], gender: 'Nam' },
  'VN-DRY': { category: 'Áo chạy bộ', sports: ['Chạy bộ'], gender: 'Cả hai' },
  'KD-TEE': { category: 'Áo thun', sports: ['Chạy bộ', 'Tập gym'], gender: 'Cả hai' },
  'BR-GYM': { category: 'Áo tập gym', sports: ['Tập gym'], gender: 'Nam' },
  'KD-WND': { category: 'Áo khoác', sports: ['Chạy bộ', 'Đi bộ'], gender: 'Cả hai' },
  'VN-SHO': { category: 'Quần short', sports: ['Chạy bộ', 'Tập gym'], gender: 'Nam' },
  'KD-JOG': { category: 'Quần dài', sports: ['Tập gym', 'Đi hằng ngày'], gender: 'Cả hai' },
  'OZ-LEG': { category: 'Quần legging', sports: ['Yoga', 'Tập gym'], gender: 'Nữ' },
  'VN-SOC': { category: 'Vớ', sports: ['Chạy bộ', 'Tập gym', 'Đi bộ'], gender: 'Cả hai' },
  'KD-BAG': { category: 'Balo', sports: ['Tập gym', 'Đi hằng ngày'], gender: 'Cả hai' },
  'BR-CAP': { category: 'Nón', sports: ['Chạy bộ', 'Đi hằng ngày'], gender: 'Cả hai' },
}
/** Gắn các thông tin đó cho hàng mẫu. Sổ đã lưu từ trước chưa có thì cũng được gắn, hàng chủ shop tự thêm thì giữ nguyên. */
export const withTraits = (b: Book): Book => ({
  ...b,
  products: b.products.map((p) => (isSample(p) && !p.category ? { ...p, ...TRAITS[p.sku] } : p)),
})

export function sampleBook(): Book {
  seed = 2027
  const makeItem =
    (done: boolean) =>
    ([offset, kind, name, m, category, supplierId]: Money, i: number): Item => ({
      id: `${done ? 'd' : 'p'}${i}`,
      kind,
      name,
      amount: Math.round(m * 1e6),
      category,
      date: dayAt(offset),
      done,
      supplierId,
      pinned: !done && name === 'Thuê mặt bằng cửa hàng',
    })
  let items: Item[] = [...PLANNED.map(makeItem(false)), ...DONE.map(makeItem(true))]

  const products: Product[] = PRODUCTS.map((r, i) => ({
    id: `s${i}`,
    sku: r.sku,
    name: r.name,
    brand: r.brand,
    group: r.group,
    cost: r.cost * 1000,
    price: r.price * 1000,
    min: r.group === 'Phụ kiện' ? 4 : 2,
    variants: r.colors
      .flatMap((c) => r.sizes.map((s) => (s === 'Một cỡ' ? c : `${c}, ${s}`)))
      .map((n, k) => ({ id: `s${i}.${k}`, name: n, opening: 0, shop: 0 })),
  }))
  // Trên sàn thường để giá cao hơn một chút để bù phí.
  const marketPrice = (p: Product) => Math.round((p.price * 1.05) / 1e4) * 1e4
  const listings: WebListing[] = products.flatMap((p, i) => {
    const { web, text, colors } = PRODUCTS[i]
    return web
      ? [
          {
            id: p.id,
            state: web,
            title: p.name,
            text,
            price: p.price,
            photos: text ? colors.map((c) => `art:${c}`) : [],
            variants: p.variants.map((v) => v.id),
            date: dayAt(web === 'draft' ? -1 : -30 + i),
          },
        ]
      : []
  })
  const market: MarketListing[] = [
    ...(['Shopee', 'TikTok Shop'] as const).flatMap((channel) =>
      products
        .filter((_, i) => PRODUCTS[i].on.includes(channel))
        .map((p): MarketListing => ({
          id: `${channel === 'Shopee' ? 'sp' : 'tt'}${p.id}`,
          channel,
          title: `${p.name} chính hãng`,
          price: marketPrice(p),
          state: 'live',
          productId: p.id,
        })),
    ),
    { id: 'spx', channel: 'Shopee', title: 'Nón thể thao Brundo Trucker', price: 62e4, state: 'live' },
    { id: 'ttx', channel: 'TikTok Shop', title: 'Combo 2 đôi giày chạy bộ Tirosa', price: 345e4, state: 'live' },
    { id: 'tty', channel: 'TikTok Shop', title: 'Balo Kandrel Daily học sinh', price: 89e4, state: 'review' },
  ]
  const heaps = Object.fromEntries(
    CHANNELS.map((c) => [
      c,
      products.flatMap((p, i) => {
        const r = PRODUCTS[i],
          on = c === 'Cửa hàng' || (c === 'Web riêng' ? r.web === 'live' : r.on.includes(c as Market))
        return on ? Array<Product>(r.weight).fill(p) : []
      }),
    ]),
  ) as Record<Channel, Product[]>
  const lines = (c: Channel): Line[] => {
    const chosen = new Map<string, Line>()
    for (let n = 1 + Math.floor(rnd() * rnd() * 3); n > 0; n--) {
      const p = pick(heaps[c]),
        v = pick(p.variants)
      chosen.set(v.id, {
        variant: v.id,
        qty: rnd() < (p.price < 1e6 ? 0.15 : 0.02) ? 2 : 1,
        price: c === 'Shopee' || c === 'TikTok Shop' ? marketPrice(p) : p.price,
      })
    }
    return [...chosen.values()]
  }
  const customers: Customer[] = Array.from({ length: 260 }, (_, i) => ({
    id: `k${i}`,
    name: `${SURNAMES[i % 13]} ${NAMES[i % 20]}`,
    phone: `0900 000 ${String(200 + i)}`,
    place: pick(PLACES),
    kind: 'retail' as const,
    note: '',
  }))
  // Một nhóm nhỏ khách quen mua lặp lại, phần còn lại mua rải rác.
  const someone = () => (rnd() < 0.25 ? customers[Math.floor(rnd() * 22)] : pick(customers))

  const shifts: Shift[] = [],
    morning = new Date().getHours() < 15
  for (let d = -34; d <= 0; d++)
    for (const [k, name, from, to] of [
      [0, 'Ca sáng', '09:00', '15:00'],
      [1, 'Ca chiều', '15:00', '21:30'],
    ] as const) {
      if (d === 0 && k === 1 && morning) continue
      shifts.unshift({
        id: `ca${d}.${k}`,
        date: dayAt(d),
        name,
        staff: STAFF[(d + 35 + k) % 3],
        from: d === 0 && k === (morning ? 0 : 1) ? startedBy(from) : from,
        float: 1e6,
        ...(d < 0 || (k === 0 && !morning) ? { to, kept: 1e6 } : {}),
      })
    }

  type Draft = Omit<Order, 'id' | 'code'>
  const drafts: Draft[] = []
  for (let d = -34; d <= 0; d++)
    for (const channel of CHANNELS) {
      const store = channel === 'Cửa hàng',
        { orders, cancel, back } = PACE[channel],
        weekday = new Date(`${dayAt(d)}T12:00`).getDay()
      // Tuần gần đây bán nhỉnh hơn, cuối tuần đông hơn.
      const n = Math.max(
        d === 0 ? 3 : 0,
        Math.floor(orders * (weekday % 6 ? 0.9 : 1.35) * (d > -14 ? 1.12 : 1) * (0.6 + rnd() * 0.8) + rnd()),
      )
      for (let i = 0; i < n; i++) {
        const luck = rnd(),
          dice = rnd(),
          who = store && rnd() < 0.65 ? null : someone()
        const status: Status =
          d < -1 && luck < cancel
            ? 'cancel'
            : d < -5 && luck < cancel + back
              ? 'return'
              : store || d < -3
                ? 'done'
                : d === 0
                  ? dice < 0.55
                    ? 'new'
                    : 'pack'
                  : d === -1 && dice < 0.4
                    ? 'pack'
                    : 'ship'
        const list = lines(channel),
          today = shifts.filter((s) => s.date === dayAt(d))
        drafts.push({
          channel,
          customer: who?.name ?? WALK_IN,
          customerId: who?.id,
          place: store ? 'Mua tại cửa hàng' : who!.place,
          lines: list,
          date: dayAt(d),
          status,
          confirmed: store || status === 'new' || status === 'cancel' ? undefined : dayAt(d),
          shipped: isOut(status) ? dayAt(store ? d : Math.min(0, d + 1)) : undefined,
          received: status === 'done' && !store ? dayAt(Math.min(0, d + 1 + transitDays(who!.place))) : undefined,
          ...(store
            ? {
                pay: rnd() < 0.42 ? ('cash' as const) : ('bank' as const),
                shiftId: today[Math.floor(rnd() * today.length)].id,
                itemId: `thu${d}`,
              }
            : { fee: Math.round((totalOf(list) * FEES[channel]) / 100) }),
        })
      }
    }
  // Hai đơn chờ đóng gói đặt trúng phân loại đã hết, để thấy cảnh báo thiếu hàng.
  const wait = drafts.filter((o) => o.status === 'pack' && o.channel !== 'Web riêng')
  EMPTY.forEach((variant, i) => {
    const o = wait[i * 2]
    o.lines = [{ variant, qty: 1, price: marketPrice(products[Number(variant.slice(1).split('.')[0])]) }]
    o.fee = Math.round((totalOf(o.lines) * FEES[o.channel as Online]) / 100)
  })

  const receipts = (date: number, name: string, category: string, id: string, list: Draft[], done: boolean) => {
    if (list.length)
      items.push({
        id,
        kind: 'in',
        name,
        category,
        amount: list.reduce((s, o) => s + netOf(o as Order), 0),
        date: dayAt(date),
        done,
        settle: !done,
      })
  }
  for (let d = -34; d <= 0; d++)
    receipts(
      d,
      'Bán tại cửa hàng',
      'Cửa hàng',
      `thu${d}`,
      drafts.filter((o) => o.itemId === `thu${d}` && isOut(o.status)),
      true,
    )
  for (const c of ONLINE)
    for (const [from, to, paid] of PERIODS[c]) {
      const id = `${c[0]}${paid}`,
        mine = drafts.filter((o) => o.channel === c && isOut(o.status) && o.date >= dayAt(from) && o.date <= dayAt(to))
      mine.forEach((o) => {
        o.itemId = id
      })
      receipts(paid, SETTLE[c]!.name, SETTLE[c]!.category, id, mine, paid < 0)
    }
  const team = (
    customer: string,
    place: string,
    offset: number,
    due: number,
    paid: boolean,
    list: [sku: string, variant: string, qty: number][],
    note = '',
  ) => {
    let c = customers.find((x) => x.name === customer)
    if (!c)
      customers.unshift(
        (c = {
          id: `kb${customers.length}`,
          name: customer,
          phone: `0900 000 0${(customers.length % 90) + 10}`,
          place,
          kind: 'bulk',
          note,
        }),
      )
    const id = `t${offset}`,
      bought = list.map(([sku, name, qty]) => ({
        variant: variantOf(sku, name),
        qty,
        price: Math.round(PRODUCTS.find((p) => p.sku === sku)!.price * 0.9) * 1000,
      })),
      total = totalOf(bought),
      deposit = minDeposit(total)
    drafts.push({
      channel: 'Cửa hàng',
      customer,
      customerId: c.id,
      place,
      date: dayAt(offset),
      shipped: dayAt(offset),
      due: dayAt(due),
      itemId: id,
      status: 'done',
      lines: bought,
      pay: 'later',
      deposit: { amount: deposit, by: 'bank', itemId: `${id}c` },
    })
    items.push({
      id,
      kind: 'in',
      name: customer,
      category: TEAM,
      amount: total - deposit,
      date: dayAt(due),
      done: paid,
      pinned: customer === 'CLB chạy bộ Sông Hàn' && !paid,
    })
    items.push({
      id: `${id}c`,
      kind: 'in',
      name: `Đặt cọc của ${customer}`,
      category: TEAM,
      amount: deposit,
      date: dayAt(offset),
      done: true,
    })
  }
  team(
    'CLB chạy bộ Sông Hàn',
    'Đà Nẵng',
    -33,
    -19,
    true,
    [
      ['VN-DRY', 'Đỏ, M', 8],
      ['VN-DRY', 'Đỏ, L', 6],
    ],
    'Hay trả chậm vài ngày, nên nhắc trước hạn.',
  )
  team('CLB chạy bộ Sông Hàn', 'Đà Nẵng', -18, -4, false, [
    ['VN-SHO', 'Đen, L', 10],
    ['KD-TEE', 'Cam đất, L', 14],
  ])
  team('Đội bóng An Phát', 'TP.HCM', -27, -13, false, [
    ['KD-JOG', 'Đen, M', 4],
    ['VN-SOC', 'Trắng, L', 6],
  ])
  team('Trường quốc tế Mây Xanh', 'TP.HCM', -52, -38, false, [['BR-GYM', 'Đỏ, S', 5]])
  team('CLB cầu lông Tân Bình', 'TP.HCM', -2, 12, false, [
    ['BR-GYM', 'Đỏ, M', 8],
    ['BR-GYM', 'Đỏ, L', 6],
  ])

  const orders: Order[] = drafts
    .map((o, i) => ({ o, i }))
    .sort((a, b) => a.o.date.localeCompare(b.o.date) || a.i - b.i)
    .map(({ o }, i) => ({ ...o, id: `o${i}`, code: `VD${1041 + i}` }))
    .reverse()
  // Tiền đếm lúc chốt ca, vài ca lệch một ít.
  for (const s of shifts)
    if (s.to) {
      const sold = (s.sold = shiftTotals(orders, s.id))
      const cash = sold.cash,
        diff = s.id === 'ca-2.1' ? -5e4 : s.id === 'ca-9.0' ? 2e4 : 0
      s.counted = s.float + cash + diff
      if (diff) {
        s.note = diff < 0 ? 'Thối nhầm tiền cho khách' : 'Khách không lấy tiền lẻ'
        items.push({
          id: `l${s.id}`,
          kind: diff > 0 ? 'in' : 'out',
          name: `Lệch két ${s.name.toLowerCase()}`,
          category: diff > 0 ? 'Thu khác' : 'Chi khác',
          amount: Math.abs(diff),
          date: s.date,
          done: true,
        })
      }
    }

  const lot = (sku: string, qty: number, only?: string[]): Line[] => {
    const p = products.find((x) => x.sku === sku)!
    return p.variants.filter((v) => !only || only.includes(v.id)).map((v) => ({ variant: v.id, qty, price: p.cost }))
  }
  const purchases: Purchase[] = [
    {
      id: 'g2',
      code: 'NH103',
      supplierId: 'n1',
      lines: [...lot('KD-RET', 6, [EMPTY[0], LOW[0]]), ...lot('KD-TEE', 10, [LOW[4]])],
      date: dayAt(-2),
      expected: dayAt(3),
      status: 'wait',
      itemId: 'g2t',
    },
    {
      id: 'g1',
      code: 'NH102',
      supplierId: 'n3',
      lines: lot('VN-SOC', 20),
      date: dayAt(-9),
      expected: dayAt(-1),
      status: 'wait',
      itemId: 'g1t',
    },
    {
      id: 'g0',
      code: 'NH101',
      supplierId: 'n0',
      lines: [...lot('VN-RUN', 3), ...lot('VN-DRY', 4), ...lot('VN-SHO', 3)],
      date: dayAt(-13),
      expected: dayAt(-6),
      got: dayAt(-6),
      status: 'got',
      itemId: 'g0t',
    },
  ]
  purchases.forEach((o, i) =>
    items.push({
      id: `${o.id}t`,
      kind: 'out',
      name: `${SUPPLIERS.find((x) => x.id === o.supplierId)!.name}, đơn ${o.code}`,
      category: 'Nhập hàng',
      amount: totalOf(o.lines),
      date: dayAt([24, 12, 8][i]),
      done: false,
      supplierId: o.supplierId,
      pinned: o.id === 'g0',
    }),
  )
  const cap = variantOf('BR-CAP', 'Đen')
  const moves: StockMove[] = [
    ...purchases[2].lines.map((l, i) => ({
      id: `m${i}`,
      variant: l.variant,
      qty: l.qty,
      date: dayAt(-6),
      type: 'in' as const,
      note: 'Đơn nhập NH101',
      purchaseId: 'g0',
    })),
    { id: 'mk', variant: cap, qty: -2, date: dayAt(-3), type: 'count', note: 'Kiểm kho' },
  ]
  const transfers = [...lot('VN-RUN', 1), ...lot('VN-DRY', 2)].map((l, i) => ({
    id: `c${i}`,
    variant: l.variant,
    qty: l.qty,
    date: dayAt(-5),
    note: 'Bổ sung cửa hàng',
  }))

  const none = { at: '', auto: true, buffer: 0, fee: 0, pushed: {} }
  const empty: Book = {
      day: dayAt(0),
      items,
      opening: 0,
      products,
      orders,
      moves,
      customers,
      suppliers: SUPPLIERS,
      purchases,
      transfers,
      shifts,
      listings,
      market,
      sync: {
        'Web riêng': { ...none, fee: 2 },
        Shopee: { ...none, fee: 18, buffer: 1 },
        'TikTok Shop': { ...none, fee: 19, buffer: 1 },
      },
    },
    all = levels(empty)
  // Lùi từ số tồn mong muốn hôm nay ra số tồn đầu kỳ, ở cả kho và cửa hàng.
  const moved = new Map<string, number>(),
    count = (id: string, n: number) => moved.set(id, (moved.get(id) ?? 0) + n)
  transfers.forEach((t) => count(t.variant, t.qty))
  orders
    .filter((o) => o.channel === 'Cửa hàng' && isOut(o.status))
    .forEach((o) => o.lines.forEach((l) => count(l.variant, -l.qty)))
  const stocked = products.map((p, i) => ({
    ...p,
    variants: p.variants.map((v) => {
      const free = EMPTY.includes(v.id)
        ? 0
        : LOW.includes(v.id)
          ? 1 + Math.floor(rnd() * 2)
          : Math.max(p.min + 1, Math.round(PRODUCTS[i].stock * (0.6 + rnd() * 0.8)))
      const inStore = NOT_IN_STORE.includes(v.id) ? 0 : Math.max(free ? 1 : 0, Math.round(free * 0.35))
      return {
        ...v,
        opening: all[v.id].held * Number(!EMPTY.includes(v.id)) + free - all[v.id].on,
        shop: inStore - (moved.get(v.id) ?? 0),
      }
    }),
  }))
  let book: Book = setPlans({ ...empty, day: dayAt(0), products: stocked })
  book = autoSync({ ...book, opening: 118.4e6 - balance(book) })
  // TikTok Shop đang tắt tự đồng bộ nên hiện số tồn của hôm qua, vài phân loại hiện nhiều hơn số thật.
  book = push(book, 'TikTok Shop')
  const old = { ...book.sync['TikTok Shop'].pushed },
    drift: Record<string, number> = {
      [EMPTY[0]]: 2,
      [EMPTY[1]]: 1,
      [LOW[2]]: 3,
      [LOW[3]]: 3,
      [LOW[4]]: 2,
      [variantOf('VN-SOC', 'Trắng, M')]: 4,
      [variantOf('VN-SHO', 'Xám, L')]: 2,
    }
  for (const [id, n] of Object.entries(drift)) old[id] = (old[id] ?? 0) + n
  const ago = (min: number) => new Date(Date.now() - min * 6e4).toISOString()
  book = setSync(book, 'TikTok Shop', { auto: false, pushed: old, at: ago(26 * 60) })
  // Một đơn giao không thành công đang trên đường về, để thấy bước nhận hàng hoàn.
  const failed = book.orders.findLast((o) => o.status === 'ship')
  if (failed) book = sendBack(book, failed.id, 'Giao không thành công')
  // Một đơn giao quá ngày hẹn, tiền chưa về.
  const slow = book.orders.findLast(
    (o) =>
      o.channel !== 'Cửa hàng' &&
      o.status === 'done' &&
      o.date >= dayAt(-6) &&
      transitDays(o.place) > 1 &&
      !book.items.find((t) => t.id === o.itemId)?.done,
  )
  if (slow)
    book = {
      ...book,
      orders: book.orders.map((o) => (o === slow ? { ...o, status: 'ship', received: undefined } : o)),
    }
  return withSources(
    withColors(withTraits(withWide(setSync(setSync(book, 'Shopee', { at: ago(4) }), 'Web riêng', { at: ago(1) })))),
  )
}
