import type { Book } from './data'

type Row = { id: string }
type Fields = Record<string, unknown>
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)
const isRows = (v: unknown): v is Row[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'object' && x !== null && 'id' in x)
const isFields = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v)

function revert(now: unknown, before: unknown, after: unknown): unknown {
  if (before === after) return now
  if (isRows(now) && isRows(before) && isRows(after)) {
    const current = new Map(now.map((x) => [x.id, x])),
      made = new Map(after.map((x) => [x.id, x])),
      old = new Set(before.map((x) => x.id))
    // Dòng thêm sau thao tác thì giữ, dòng do chính thao tác tạo ra thì bỏ, dòng bị thao tác xoá thì trả lại.
    return [
      ...now.filter((x) => !made.has(x.id) && !old.has(x.id)),
      ...before.flatMap((x) =>
        !made.has(x.id) ? [x] : current.has(x.id) ? [revert(current.get(x.id), x, made.get(x.id))] : [],
      ),
    ]
  }
  if (isFields(now) && isFields(before) && isFields(after)) {
    const next = { ...now }
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const value = revert(now[k], before[k], after[k])
      if (value === undefined) delete next[k]
      else next[k] = value
    }
    return next
  }
  return !same(before, after) && same(now, after) ? before : now
}

/** Đảo đúng một thao tác: chỉ những chỗ khác nhau giữa `before` và `after` quay về như cũ, thay đổi làm sau đó giữ nguyên. */
export const undoChange = (now: Book, before: Book, after: Book) => revert(now, before, after) as Book
