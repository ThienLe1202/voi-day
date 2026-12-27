import { matches } from '@/lib/utils'
import { partsOf } from './channels'
import type { Book } from './data'
import { barcodeOf } from './scanner'
import { GROUPS, SPORTS, type Levels, type Product } from './shop'

/** Điều kiện lọc ở quầy. Trong một mục chọn nhiều thì khớp một là đủ, giữa các mục thì phải khớp hết. */
export type Filters = {
  category: string
  sports: string[]
  brands: string[]
  genders: string[]
  sizes: string[]
  prices: string[]
  /** chỉ hiện hàng có sẵn ở cửa hàng, không cần vào kho lấy */ near: boolean
}
export type Facet = 'sports' | 'brands' | 'genders' | 'sizes' | 'prices'
export const NO_FILTERS: Filters = {
  category: 'all',
  sports: [],
  brands: [],
  genders: [],
  sizes: [],
  prices: [],
  near: false,
}
export const FACETS: [key: Facet, title: string][] = [
  ['sports', 'Bộ môn'],
  ['genders', 'Giới tính'],
  ['brands', 'Thương hiệu'],
  ['sizes', 'Size còn hàng'],
  ['prices', 'Giá bán'],
]
const PRICES: Record<string, [from: number, to: number]> = {
  'Dưới 1 triệu': [0, 1e6],
  '1 đến 2 triệu': [1e6, 2e6],
  '2 đến 3 triệu': [2e6, 3e6],
  'Từ 3 triệu': [3e6, Infinity],
}

/** Sản phẩm chưa xếp danh mục nhỏ thì đứng ở nhóm hàng lớn. */
export const categoryOf = (p: Product) => p.category ?? p.group
/** Danh mục đang có hàng, gom theo nhóm hàng lớn. */
export const categoriesOf = (b: Book) =>
  GROUPS.map((group) => ({
    group,
    names: [...new Set(b.products.filter((p) => p.group === group).map(categoryOf))],
  })).filter((g) => g.names.length)

const meets = (picked: string[], has: (x: string) => boolean) => !picked.length || picked.some(has)

export function passes(p: Product, f: Filters, query: string, all: Levels) {
  return (
    (f.category === 'all' || categoryOf(p) === f.category) &&
    meets(f.sports, (x) => !!p.sports?.includes(x)) &&
    meets(f.genders, (x) => p.gender === x || p.gender === 'Cả hai') &&
    meets(f.brands, (x) => p.brand === x) &&
    meets(f.prices, (x) => p.price >= PRICES[x][0] && p.price < PRICES[x][1]) &&
    // Chữ tìm, size và chỗ để hàng phải đúng trên cùng một phân loại.
    p.variants.some((v) => {
      const { free, shop } = all[v.id]
      return (
        (!query.trim() || matches(`${p.sku} ${p.brand} ${p.name} ${v.name} ${barcodeOf(v.id)}`, query)) &&
        (!f.sizes.length || (free > 0 && f.sizes.includes(partsOf(v.name).size))) &&
        (!f.near || (free > 0 && shop > 0))
      )
    })
  )
}

const LETTERS = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const sizeOrder = (s: string) => (LETTERS.includes(s) ? 1000 + LETTERS.indexOf(s) : Number(s) || 2000)

/** Size giày là số, size quần áo là chữ. Tách riêng để không trộn hai loại trong một hàng. */
export const sizeRows = (sizes: string[]): [name: string, sizes: string[]][] =>
  [
    ['Giày', sizes.filter((s) => Number(s))] as [string, string[]],
    ['Quần áo, vớ', sizes.filter((s) => !Number(s))] as [string, string[]],
  ].filter(([, list]) => list.length)

/** Các lựa chọn của từng mục, lấy từ hàng đang có. Size chỉ lấy từ hàng khớp danh mục và các điều kiện khác đang chọn,
    nên chọn Chạy bộ và Nữ thì không còn size quần áo hay size giày không liên quan. */
export function optionsOf(b: Book, f: Filters, all: Levels): Record<Facet, string[]> {
  const inCategory = b.products.filter((p) => passes(p, { ...f, sizes: [] }, '', all))
  const sizes = inCategory.flatMap((p) => p.variants.map((v) => partsOf(v.name).size)).filter(Boolean)
  return {
    sports: SPORTS.filter((x) => b.products.some((p) => p.sports?.includes(x))),
    genders: ['Nam', 'Nữ'],
    brands: [...new Set(b.products.map((p) => p.brand))].sort(),
    sizes: [...new Set([...sizes, ...f.sizes])].sort((x, y) => sizeOrder(x) - sizeOrder(y)),
    prices: Object.keys(PRICES),
  }
}

export const toggled = (f: Filters, key: Facet, x: string): Filters => ({
  ...f,
  [key]: f[key].includes(x) ? f[key].filter((y) => y !== x) : [...f[key], x],
})
/** Số điều kiện đang bật trong bảng lọc, không tính danh mục. */
export const countActive = (f: Filters) => FACETS.reduce((n, [k]) => n + f[k].length, 0) + (f.near ? 1 : 0)
