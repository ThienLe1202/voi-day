import { useEffect, useRef } from 'react'

/** Nút lùi của trình duyệt đóng khung chi tiết hoặc hộp trên cùng trước, rồi mới rời trang.
    Mỗi lớp đang mở có một mục riêng trong lịch sử, cùng địa chỉ với trang bên dưới.
    `i` là thứ tự của mục trong lịch sử, `layer` là số lớp đang mở ở mục đó. */
type Entry = { i: number; layer: number }
type Layer = { close: () => void }
const layers: Layer[] = []
const entry = () => history.state as Entry | null
let last = entry()?.i ?? -1,
  timer = 0
/** đang tự lùi, không phải người dùng bấm */ let leaving: (() => void) | null = null

/** Mục mới do đổi địa chỉ chưa có số thứ tự thì đánh số. */
const stamp = () => {
  if (!entry()) history.replaceState({ i: last + 1, layer: 0 } satisfies Entry, '')
  last = entry()!.i
}
const goBack = (steps: number, then: () => void) => {
  leaving = then
  history.go(-steps)
}
/** Cho số mục trong lịch sử khớp với số lớp đang mở. */
function settle() {
  if (leaving) return
  stamp()
  const at = entry()!.layer
  for (let layer = at + 1; layer <= layers.length; layer++) history.pushState({ i: ++last, layer } satisfies Entry, '')
  if (at > layers.length) goBack(at - layers.length, settle)
}
/** Đợi một nhịp để lớp vừa đóng kịp được thay bằng lớp khác hoặc trang khác. */
const settleSoon = () => {
  clearTimeout(timer)
  timer = window.setTimeout(settle, 150)
}

stamp()
// Tải lại trang lúc đang mở một lớp thì lớp đó không còn.
settleSoon()
addEventListener('popstate', () => {
  const fresh = !entry()
  stamp()
  if (leaving) {
    const then = leaving
    leaving = null
    then()
    return
  }
  if (!fresh)
    layers
      .slice(entry()!.layer)
      .reverse()
      .forEach((l) => l.close())
  settleSoon()
})

export function useLayer(open: boolean, onClose: () => void) {
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    if (!open) return
    const layer: Layer = { close: () => close.current() }
    layers.push(layer)
    if (layers.length > (entry()?.layer ?? 0)) settle()
    return () => {
      layers.splice(layers.indexOf(layer), 1)
      settleSoon()
    }
  }, [open])
}

/** Đổi vai thì về đầu lịch sử rồi mở trang mới ở đó, để nút lùi không đưa về màn của vai cũ.
    `turn` đổi vai, chạy ngay sau khi địa chỉ đã đổi. */
export function restartAt(hash: string, turn: () => void) {
  clearTimeout(timer)
  const land = () => {
    history.replaceState({ i: 0, layer: 0 } satisfies Entry, '', `#${hash}`)
    last = 0
    turn()
    dispatchEvent(new HashChangeEvent('hashchange'))
    settleSoon()
  }
  if (entry()?.i) goBack(entry()!.i, land)
  else land()
}
