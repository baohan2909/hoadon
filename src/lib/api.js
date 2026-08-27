import { SUPABASE_URL, ANON_KEY, FN_PORTAL, FN_DATA, FN_AI } from './config'

const base = () => `${SUPABASE_URL}/functions/v1`
const SS_KEY = 'ns_hd_session'

function curToken() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SS_KEY) || 'null')
    if (s && s.token && (!s.exp || new Date(s.exp) > new Date())) return s.token
  } catch (_) {}
  return ''
}

async function callFn(fn, body) {
  const headers = { 'Content-Type': 'application/json' }
  if (ANON_KEY) { headers['apikey'] = ANON_KEY; headers['Authorization'] = `Bearer ${ANON_KEY}` }

  const tok = curToken()
  const payload = (tok && body && body.token == null) ? { ...body, token: tok } : body

  let r
  try {
    r = await fetch(`${base()}/${fn}`, { method: 'POST', headers, body: JSON.stringify(payload) })
  } catch (e) {
    return { ok: false, loi: 'Không gọi được server (mạng/URL)', chi_tiet: String(e) }
  }

  if (r.status === 401 && tok) {
    try { sessionStorage.removeItem(SS_KEY) } catch (_) {}
    location.reload()
    return { ok: false, het_han: true, loi: 'Phiên đã hết hạn' }
  }

  const t = await r.text()
  try { return JSON.parse(t) }
  catch { return { ok: false, loi: 'Phản hồi không phải JSON', tho: t, status: r.status } }
}

// ---- Cổng thuế ----
export const portal = {
  captcha: () => callFn(FN_PORTAL, { action: 'captcha' }),
  login: (mst, password, captcha, ckey) => callFn(FN_PORTAL, { action: 'login', mst, password, captcha, ckey }),
  pull: (token, loai, tu_ngay, den_ngay, mst, state) => callFn(FN_PORTAL, { action: 'pull', token, loai, tu_ngay, den_ngay, mst, state }),
  detail: (token, hd) => callFn(FN_PORTAL, { action: 'detail', token, ...hd }),
  xml: (token, hd) => callFn(FN_PORTAL, { action: 'xml', token, ...hd }),
  raSoat: (token, loai, tu_ngay, den_ngay, state) => callFn(FN_PORTAL, { action: 'rasoat', token, loai, tu_ngay, den_ngay, state }),
}

// ---- Đọc dữ liệu ----
export const data = {
  stats: (tu, den) => callFn(FN_DATA, { action: 'stats', tu, den }),
  list: (q) => callFn(FN_DATA, { action: 'list', ...q }),
  one: (id) => callFn(FN_DATA, { action: 'one', id }),
  xoaHoaDon: (ids) => callFn(FN_DATA, { action: 'xoa_hoadon', ids }),
  batches: () => callFn(FN_DATA, { action: 'batches' }),
  accounts: () => callFn(FN_DATA, { action: 'accounts' }),
  nhatKy: (row) => callFn(FN_DATA, { action: 'nhat_ky', ...row }),
  kyList: () => callFn(FN_DATA, { action: 'ky_list' }),
  kyTao: (nam, loai_ky) => callFn(FN_DATA, { action: 'ky_tao', nam, loai_ky }),
  kyKhoa: (ma_ky, khoa) => callFn(FN_DATA, { action: 'ky_khoa', ma_ky, khoa }),
  ganKy: () => callFn(FN_DATA, { action: 'gan_ky' }),
  bangKe: (q) => callFn(FN_DATA, { action: 'bangke', ...q }),
  quet: () => callFn(FN_DATA, { action: 'quet' }),
  canhbaoList: (q) => callFn(FN_DATA, { action: 'canhbao_list', ...q }),
  canhbaoCapnhat: (ids, trang_thai) => callFn(FN_DATA, { action: 'canhbao_capnhat', ids, trang_thai }),
  nccRuiroList: () => callFn(FN_DATA, { action: 'ncc_ruiro_list' }),
  nccRuiroNhap: (rows) => callFn(FN_DATA, { action: 'ncc_ruiro_nhap', rows }),
  nccRuiroXoa: (mst) => callFn(FN_DATA, { action: 'ncc_ruiro_xoa', mst }),
  saokeNhap: (rows) => callFn(FN_DATA, { action: 'saoke_nhap', rows }),
  saokeList: (q) => callFn(FN_DATA, { action: 'saoke_list', ...q }),
  saokeBoqua: (id) => callFn(FN_DATA, { action: 'saoke_boqua', id }),
  khopTuDong: () => callFn(FN_DATA, { action: 'khop_tudong' }),
  khopTay: (saoke_id, hoadon_id) => callFn(FN_DATA, { action: 'khop_tay', saoke_id, hoadon_id }),
  congnoList: (q) => callFn(FN_DATA, { action: 'congno_list', ...q }),
  doiChieu: () => callFn(FN_DATA, { action: 'doi_chieu' }),
  tkSave: (row) => callFn(FN_DATA, { action: 'tk_save', ...row }),
  bcaoThue: (ma_ky) => callFn(FN_DATA, { action: 'bcao_thue', ma_ky }),
  bcaoNcc: (q) => callFn(FN_DATA, { action: 'bcao_ncc', ...q }),
  bcaoKh: (q) => callFn(FN_DATA, { action: 'bcao_kh', ...q }),
  demThieu: () => callFn(FN_DATA, { action: 'dem_thieu' }),
  thieuChiTiet: (nguon) => callFn(FN_DATA, { action: 'thieu_chitiet', nguon }),
  // ── Sổ mua vào (v0.70) ──
  smvList: (q) => callFn(FN_DATA, { action: 'smv_list', ...q }),
  smvDinhKhoan: (q) => callFn(FN_DATA, { action: 'smv_dinhkhoan', ...q }),
  smvDuyet: (ids) => callFn(FN_DATA, { action: 'smv_duyet', ids }),
  nccDongBo: () => callFn(FN_DATA, { action: 'ncc_dongbo' }),
  nccList: (q) => callFn(FN_DATA, { action: 'ncc_list', ...q }),
  nccLuat: (q) => callFn(FN_DATA, { action: 'ncc_luat', ...q }),
  nccKiem: (q) => callFn(FN_DATA, { action: 'ncc_kiem', ...q }),
  // ── Xuất Bravo (v0.71) ──
  cauhinhList: () => callFn(FN_DATA, { action: 'cauhinh_list' }),
  cauhinhSave: (rows) => callFn(FN_DATA, { action: 'cauhinh_save', rows }),
  xuatData: (ky) => callFn(FN_DATA, { action: 'xuat_data', ky }),
  xuatGhi: (q) => callFn(FN_DATA, { action: 'xuat_ghi', ...q }),
  xuatBatchList: () => callFn(FN_DATA, { action: 'xuat_batch_list' }),
  xuatBatchHuy: (id) => callFn(FN_DATA, { action: 'xuat_batch_huy', id }),
  // ── Danh mục + map (v0.74) ──
  dmNap: (bang, rows) => callFn(FN_DATA, { action: 'dm_nap', bang, rows }),
  dmDem: () => callFn(FN_DATA, { action: 'dm_dem' }),
  xuatKiem: (ky) => callFn(FN_DATA, { action: 'xuat_kiem', ky }),
  mapDoiTuong: (khoa, ma) => callFn(FN_DATA, { action: 'map_doituong', khoa, ma }),
  mapVatTu: (ten_kd, ma) => callFn(FN_DATA, { action: 'map_vattu', ten_kd, ma }),
  // ── Bàn kế toán tháng (v0.80) ──
  kyDem: () => callFn(FN_DATA, { action: 'ky_dem' }),
  banList: () => callFn(FN_DATA, { action: 'ban_list' }),
  banTao: (q) => callFn(FN_DATA, { action: 'ban_tao', ...q }),
  banChay: (ban_id) => callFn(FN_DATA, { action: 'ban_chay', ban_id }),
  banXem: (ban_id) => callFn(FN_DATA, { action: 'ban_xem', ban_id }),
  banSuaDong: (q) => callFn(FN_DATA, { action: 'ban_sua_dong', ...q }),
  banSuaCt: (q) => callFn(FN_DATA, { action: 'ban_sua_ct', ...q }),
  banGiaiVatTu: (q) => callFn(FN_DATA, { action: 'ban_giai_vattu', ...q }),
  banGiaiDoiTuong: (q) => callFn(FN_DATA, { action: 'ban_giai_doituong', ...q }),
  banGoiY: (loai, ten) => callFn(FN_DATA, { action: 'ban_goi_y', loai, ten }),
  banXuat: (ban_id, nguoi) => callFn(FN_DATA, { action: 'ban_xuat', ban_id, nguoi }),
  banMoLai: (ban_id) => callFn(FN_DATA, { action: 'ban_mo_lai', ban_id }),
  banXoa: (ban_id) => callFn(FN_DATA, { action: 'ban_xoa', ban_id }),
  banLog: (ban_id) => callFn(FN_DATA, { action: 'ban_log', ban_id }),
  baoCaoThang: (ky) => callFn(FN_DATA, { action: 'bao_cao_thang', ky }),
  banBoQuaLoi: (q) => callFn(FN_DATA, { action: 'ban_bo_qua_loi', ...q }),
  banSuaLoat: (q) => callFn(FN_DATA, { action: 'ban_sua_loat', ...q }),
  banThongKe: (ban_id) => callFn(FN_DATA, { action: 'ban_thong_ke', ban_id }),
}

// ---- Trợ lý AI ----
export const ai = {
  hoi: (cau_hoi, lich_su) => callFn(FN_AI, { action: 'hoi', cau_hoi, lich_su }),
}
