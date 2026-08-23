export const money = (v) => (v == null || v === '' ? '' : Number(v).toLocaleString('vi-VN'))
export const moneyD = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('vi-VN') + 'đ')

// "2026-08-01T..." | "2026-08-01" -> "01/08/2026"
export const dateVN = (s) => {
  if (!s) return ''
  const p = String(s).slice(0, 10).split('-')
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : s
}
export const dateTimeVN = (s) => {
  if (!s) return ''
  const d = dateVN(s)
  const t = String(s).slice(11, 16)
  return t ? `${d} ${t}` : d
}

// yyyy-mm-dd của hôm nay / đầu tháng
const pad = (n) => String(n).padStart(2, '0')
export const isoToday = () => {
  const n = new Date()
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`
}
export const isoMonthStart = () => {
  const n = new Date()
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-01`
}

// Nhãn loại hóa đơn
export const LOAI = {
  mua_vao: 'Mua vào',
  ban_ra: 'Bán ra',
  mtt_mua: 'Máy tính tiền · mua',
  mtt_ban: 'Máy tính tiền · bán',
}

// Tách khoảng [tu, den] thành các đoạn nằm gọn trong 1 tháng dương lịch
export function splitMonths(tu, den) {
  const out = []
  let [y, m] = tu.slice(0, 10).split('-').map(Number)  // năm, tháng bắt đầu
  const startDay = Number(tu.slice(8, 10))
  const endT = new Date(den.slice(0, 10) + 'T00:00:00')
  let first = true
  for (;;) {
    const segStart = new Date(y, m - 1, first ? startDay : 1)
    if (segStart > endT) break
    const lastDay = new Date(y, m, 0).getDate()
    let segEnd = new Date(y, m - 1, lastDay)
    if (segEnd > endT) segEnd = endT
    const f = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    out.push({ tu: f(segStart), den: f(segEnd) })
    first = false
    m++; if (m > 12) { m = 1; y++ }
  }
  return out
}

// ── Nhãn trạng thái theo cổng thuế ──
// tthai = Trạng thái hóa đơn
export const TTHAI = {
  1: 'Hóa đơn mới', 2: 'Hóa đơn thay thế', 3: 'Hóa đơn điều chỉnh',
  4: 'Đã bị thay thế', 5: 'Đã bị điều chỉnh', 6: 'Đã bị hủy',
}
// ttxly = Kết quả kiểm tra của cơ quan thuế
export const TTXLY = {
  1: 'Cục Thuế đã nhận', 2: 'Đang kiểm tra điều kiện cấp mã', 3: 'CQT từ chối',
  4: 'Đủ điều kiện cấp mã', 5: 'Đã cấp mã hóa đơn', 6: 'Đã nhận (không mã)',
  7: 'Đã kiểm tra định kỳ (không mã)', 8: 'Đã nhận (máy tính tiền)',
}
export const nhanTthai = (v) => (v == null ? '' : (TTHAI[v] || `Mã ${v}`))
export const nhanTtxly = (v) => (v == null ? '' : (TTXLY[v] || `Mã ${v}`))
