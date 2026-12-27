import { toast } from 'sonner'

/** Một ô CSV. Chữ bắt đầu bằng dấu phép tính được thêm dấu nháy đơn để bảng tính không chạy nó như công thức. */
const cell = (v: string | number) => {
  const text = typeof v === 'number' ? String(v) : /^[=+\-@\t]/.test(v) ? `'${v}` : v
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

type Downloads = { save: (file: { filename: string; data: Blob }) => Promise<unknown> }
declare global {
  interface Window {
    /** chỉ có khi mở bản xem trước trong Claude */ claude?: { use?: (name: 'downloads') => Promise<Downloads | null> }
  }
}

/** Tải một bảng về máy. Có dấu BOM để Excel đọc đúng tiếng Việt. */
export async function saveCsv(name: string, rows: (string | number)[][]) {
  const data = new Blob(['\ufeff', rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })
  // Bản xem trước chạy trong khung bị chặn tải thẳng, phải nhờ trang bên ngoài lưu giúp.
  if (window.claude?.use) {
    try {
      const downloads = await window.claude.use('downloads')
      if (!downloads) throw new Error('downloads')
      await downloads.save({ filename: name, data })
    } catch (e) {
      // Người xem tự bấm không lưu thì không phải lỗi.
      if ((e as { code?: string }).code !== 'declined') toast.error('Chưa lưu được file')
    }
    return
  }
  const url = URL.createObjectURL(data),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
