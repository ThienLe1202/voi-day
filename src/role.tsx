import type { ReactNode } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CaretDownIcon } from '@phosphor-icons/react'
import type { Book } from './data'
import { STAFF, openShift } from './store'

/** Vai trò đang xem: chủ shop, hoặc tên một nhân viên. */
export type Role = 'owner' | (string & {})
const KEY = 'voi-day-vai-tro'

/** Các màn của nhân viên. Địa chỉ không trùng với màn nào của chủ shop. */
export const STAFF_VIEWS = ['quay', 'doi-tra', 'dong-goi', 'tra-don', 'ton-kho', 'ca-cua-toi'] as const
export type StaffView = (typeof STAFF_VIEWS)[number]
const ORDER_HASH = /^#(dong-goi|tra-don)-(VD\d+)$/
/** Mã đơn đang mở ở màn Đóng gói hoặc Tra đơn. */
export const staffOrderFromHash = () => ORDER_HASH.exec(location.hash)?.[2] ?? null
export const staffViewFromHash = (): StaffView | undefined =>
  (ORDER_HASH.exec(location.hash)?.[1] as StaffView | undefined) ??
  STAFF_VIEWS.find((v) => v === location.hash.slice(1))

const saved = (): Role => {
  try {
    const v = localStorage.getItem(KEY)
    return v && STAFF.includes(v) ? v : 'owner'
  } catch {
    return 'owner'
  }
}
/** Người đứng ca hiện giờ, hoặc người của ca gần nhất. */
export const onDuty = (b: Book) => openShift(b)?.staff ?? b.shifts[0]?.staff ?? STAFF[0]
/** Link tới một màn của nhân viên thì mở luôn bằng vai trò nhân viên. */
export const firstRole = (b: Book): Role => {
  const role = saved()
  return role === 'owner' && staffViewFromHash() ? onDuty(b) : role
}
export const keepRole = (role: Role) => {
  try {
    localStorage.setItem(KEY, role)
  } catch {
    /* trình duyệt chặn lưu trữ: chỉ đổi cho lần mở này */
  }
}

type RoleMenuProps = {
  role: Role
  book: Book
  onRole: (r: Role) => void
  /** có thì nút chỉ còn ảnh đại diện nằm bên trái, menu có thêm phần cài đặt này */ settings?: ReactNode
}
/** Ảnh đại diện, bấm vào để đổi vai trò. */
export function RoleMenu({ role, book, onRole, settings }: RoleMenuProps) {
  const shift = openShift(book),
    owner = role === 'owner',
    /** người đang đứng ca lên đầu, vì chỉ người đó bán tại quầy được */ staff = [...STAFF].sort(
      (a, b) => Number(b === shift?.staff) - Number(a === shift?.staff),
    )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="rolepick"
          title={settings ? 'Tài khoản và cài đặt' : 'Đổi vai trò'}
          aria-label={`Đang xem với vai trò ${owner ? 'chủ shop' : `nhân viên ${role}`}. ${settings ? 'Mở tài khoản và cài đặt' : 'Đổi vai trò'}`}
        >
          <span className="avatar">{owner ? 'SN' : role[0]}</span>
          {!settings && (
            <>
              <span className="who">{owner ? 'Chủ shop' : `Nhân viên ${role}`}</span>
              <CaretDownIcon size={12} />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={settings ? 'start' : 'end'}>
        {settings && <DropdownMenuLabel className="m-menu-title">Tài khoản và cài đặt</DropdownMenuLabel>}
        <DropdownMenuRadioGroup value={role} onValueChange={(r) => r !== role && onRole(r)}>
          <DropdownMenuLabel>Xem với vai trò</DropdownMenuLabel>
          <DropdownMenuRadioItem value="owner">Chủ shop</DropdownMenuRadioItem>
          {staff.map((name) => (
            <DropdownMenuRadioItem key={name} value={name}>
              Nhân viên {name}
              {shift?.staff === name && (
                <span className="ml-auto pl-3 text-meta text-muted-foreground">Đang đứng ca</span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {settings && (
          <>
            <DropdownMenuSeparator />
            {settings}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
