import React, { useState, useEffect, useRef } from 'react'
import { data } from '../../lib/api'
import { money, dateVN } from '../../lib/fmt'
import { Chip, Spin, Sel } from '../../lib/ui'

// Nhãn tiếng Việt cho từng mã lỗi động cơ phân loại sinh ra
const LOI_LABEL = {
  THIEU_MA_DOITUONG: 'Thiếu mã đối tượng',
  THIEU_MA_VATTU: 'Thiếu mã vật tư',
  NCC_RUI_RO: 'NCC đang ngừng hoạt động',
  TO_DA_HUY: 'Hóa đơn đã bị hủy',
  TO_DA_THAY_THE: 'Hóa đơn đã bị thay thế',
  TO_BI_TU_CHOI: 'Cơ quan thuế từ chối cấp mã',
  TIEN_0: 'Số tiền bằng 0',
  THIEU_DONG_HANG: 'Thiếu dòng hàng chi tiết',
}
const TRANG_THAI_LABEL = { moi: 'Mới tạo', co_loi: 'Còn lỗi', san_sang: 'Sẵn sàng xuất', da_xuat: 'Đã xuất' }

// Gom lỗi rời rạc thành từng NHÓM (theo tên vật tư / theo NCC / theo loại lỗi khác)
// để khối rà lỗi hiện "12 tờ thiếu mã X" thay vì liệt kê 12 dòng trùng lặp.
function nhomLoi(dong, ct) {
  const ctTheoDong = {}
  for (const c of ct) (ctTheoDong[c.dong_id] ||= []).push(c)
  const vattuMap = new Map(), doituongMap = new Map(), khacMap = new Map()

  for (const d of dong) {
    const loiGop = d.loi_gop || d.loi || []
    for (const c of ctTheoDong[d.id] || []) {
      if ((c.loi || []).includes('THIEU_MA_VATTU')) {
        if (!vattuMap.has(c.ten_hang)) vattuMap.set(c.ten_hang, { ten: c.ten_hang, items: [] })
        vattuMap.get(c.ten_hang).items.push({ dongId: d.id, ctId: c.id, shdon: d.shdon, nbten: d.nbten })
      }
    }
    for (const ml of loiGop) {
      if (ml === 'THIEU_MA_VATTU') continue
      if (ml === 'THIEU_MA_DOITUONG') {
        const key = d.nbmst || d.nbten
        if (!doituongMap.has(key)) doituongMap.set(key, { mst: d.nbmst, ten: d.nbten, items: [] })
        doituongMap.get(key).items.push({ dongId: d.id, shdon: d.shdon })
      } else {
        if (!khacMap.has(ml)) khacMap.set(ml, [])
        khacMap.get(ml).push({ dongId: d.id, shdon: d.shdon, nbten: d.nbten })
      }
    }
  }
  return {
    vattu: [...vattuMap.values()],
    doituong: [...doituongMap.values()],
    khac: [...khacMap.entries()].map(([ma, items]) => ({ ma, items })),
  }
}

// ══════════════════ Chọn nhiều kỳ (không gõ tay, không chú thích dài) ══════════════════
function KyPicker({ kyOptions, value, onChange }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    const h = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  function toggle(ma) { const s = new Set(value); s.has(ma) ? s.delete(ma) : s.add(ma); onChange([...s]) }
  const label = value.length === 0 ? 'Chọn kỳ…'
    : value.length === 1 ? (kyOptions.find(k => k.ma_ky === value[0])?.nhan || value[0])
    : `${value.length} kỳ đã chọn`
  return (
    <div className="sel" ref={box}>
      <button type="button" className={'sel-btn' + (value.length ? '' : ' ph')} onClick={() => setOpen(!open)}>{label}</button>
      {open && (
        <div className="sel-pop">
          <div className="sel-item" onClick={() => onChange(kyOptions.map(k => k.ma_ky))}><span><b>Chọn tất cả</b></span></div>
          {kyOptions.map(k => (
            <div key={k.ma_ky} className={'sel-item' + (value.includes(k.ma_ky) ? ' on' : '')} onClick={() => toggle(k.ma_ky)}>
              <span>{k.nhan} <span style={{ color: 'var(--ink2)', fontWeight: 400 }}>· {k.so_to} tờ</span></span>
            </div>
          ))}
          {kyOptions.length === 0 && <div className="sel-item muted">Chưa có kỳ nào</div>}
        </div>
      )}
    </div>
  )
}

// ══════════════════ Ô gõ + gợi ý dò gần đúng (trigram) ══════════════════
function GoiYInput({ loai, placeholder, onChon }) {
  const [q, setQ] = useState('')
  const [goiY, setGoiY] = useState([])
  const [open, setOpen] = useState(false)
  const timer = useRef(null)
  function onType(v) {
    setQ(v); clearTimeout(timer.current)
    if (v.trim().length < 2) { setGoiY([]); setOpen(false); return }
    timer.current = setTimeout(async () => {
      const r = await data.banGoiY(loai, v)
      setGoiY(r?.rows || []); setOpen(true)
    }, 280)
  }
  return (
    <div className="goi-y-wrap">
      <input className="inp" style={{ height: 32 }} placeholder={placeholder} value={q}
        onChange={e => onType(e.target.value)} onFocus={() => goiY.length && setOpen(true)} />
      {open && goiY.length > 0 && (
        <div className="goi-y-pop">
          {goiY.map((g, i) => (
            <div key={i} className="goi-y-item" onClick={() => { setQ(g.ma); setOpen(false); onChon(g) }}>
              <span>{g.ma} — {g.ten}{g.mst ? ` (${g.mst})` : ''}</span>
              <span className="diem">{Math.round((g.diem || 0) * 100)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ══════════════════ Khối rà lỗi — BẢNG, tìm nhanh, lọc theo loại, sửa tại dòng ══════════════════
const LOAI_LOI_TAB = [
  { v: '', label: 'Tất cả' },
  { v: 'vattu', label: 'Vật tư' },
  { v: 'doituong', label: 'Đối tượng' },
  { v: 'khac', label: 'Khác' },
]
const TRANG = 50
const boDauTim = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

function DongRaLoi({ row, banId, onReload }) {
  const [dangLuu, setDangLuu] = useState(false)
  async function apDungVatTu(item) { setDangLuu(true); await data.banGiaiVatTu({ ban_id: banId, ten: row.ten, ma: item.ma }); setDangLuu(false); onReload() }
  async function apDungDoiTuong(item) { setDangLuu(true); await data.banGiaiDoiTuong({ ban_id: banId, mst: row.mst, ten: row.ten, ma: item.ma }); setDangLuu(false); onReload() }
  async function boQua() { setDangLuu(true); await data.banBoQuaLoi({ ban_id: banId, bang: 'dong', id: row.dongId, ma_loi: row.maLoi }); setDangLuu(false); onReload() }

  return (
    <tr className={'loi-row loi-row-' + row.loai}>
      <td>{row.loai === 'vattu' && <Chip>Vật tư</Chip>}{row.loai === 'doituong' && <Chip kind="warn">Đối tượng</Chip>}{row.loai === 'khac' && <Chip kind="err">Khác</Chip>}</td>
      <td className="left">
        <b>{row.ten || <i style={{ color: 'var(--ink2)' }}>(trống)</i>}</b>
        {row.mst && <div style={{ fontSize: 10.5, color: 'var(--ink2)' }}>MST {row.mst}</div>}
      </td>
      <td><span className="dem-loi">{row.soDong}</span></td>
      <td className="left" style={{ fontSize: 11.5, color: 'var(--ink2)', maxWidth: 220 }}>
        {row.hoaDon.slice(0, 4).join(', ')}{row.hoaDon.length > 4 ? ` +${row.hoaDon.length - 4} nữa` : ''}
      </td>
      <td style={{ minWidth: 220 }}>
        {row.loai === 'vattu' && <GoiYInput loai="vattu" placeholder="Gõ tên/mã vật tư…" onChon={apDungVatTu} />}
        {row.loai === 'doituong' && <GoiYInput loai="doituong" placeholder="Gõ tên/mã đối tượng…" onChon={apDungDoiTuong} />}
        {row.loai === 'khac' && <button className="btn-ghost btn-mini" onClick={boQua} disabled={dangLuu}>Đã kiểm tra, vẫn xuất</button>}
      </td>
    </tr>
  )
}

function KhoiLoi({ nhom, banId, onReload }) {
  const [q, setQ] = useState('')
  const [locLoai, setLocLoai] = useState('')
  const [trang, setTrang] = useState(0)

  const rows = [
    ...nhom.vattu.map(v => ({ loai: 'vattu', key: 'vt' + v.ten, ten: v.ten, soDong: v.items.length, hoaDon: v.items.map(i => i.shdon) })),
    ...nhom.doituong.map(d => ({ loai: 'doituong', key: 'dt' + (d.mst || d.ten), ten: d.ten, mst: d.mst, soDong: d.items.length, hoaDon: d.items.map(i => i.shdon) })),
    ...nhom.khac.flatMap(k => k.items.map(it => ({
      loai: 'khac', key: 'kh' + k.ma + it.dongId, ten: `${LOI_LABEL[k.ma] || k.ma} — ${it.nbten}`,
      soDong: 1, hoaDon: [it.shdon], dongId: it.dongId, maLoi: k.ma,
    }))),
  ]

  const qkd = boDauTim(q)
  const loc = rows.filter(r => (!locLoai || r.loai === locLoai) && (!qkd || boDauTim(r.ten).includes(qkd)))
  const trangToi = Math.max(0, Math.ceil(loc.length / TRANG) - 1)
  const trangHt = Math.min(trang, trangToi)
  const hien = loc.slice(trangHt * TRANG, trangHt * TRANG + TRANG)

  if (!rows.length) return null

  return (
    <div>
      <div className="grid4" style={{ marginBottom: 12 }}>
        <div style={{ gridColumn: 'span 2' }}>
          <input className="inp" placeholder="Tìm nhanh theo tên vật tư / đối tượng…" value={q}
            onChange={e => { setQ(e.target.value); setTrang(0) }} />
        </div>
        <div style={{ gridColumn: 'span 2', display: 'flex', gap: 6 }}>
          {LOAI_LOI_TAB.map(t => (
            <button key={t.v} className={'subtab-btn' + (locLoai === t.v ? ' on' : '')}
              onClick={() => { setLocLoai(t.v); setTrang(0) }}>{t.label}
              {t.v && <span style={{ marginLeft: 5, opacity: .7 }}>({rows.filter(r => r.loai === t.v).length})</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="hint" style={{ marginBottom: 8 }}>
        Hiện {hien.length}/{loc.length} dòng lỗi{qkd || locLoai ? ' (đã lọc)' : ''} · mỗi dòng xử lý xong sẽ tự biến mất khỏi danh sách.
      </div>

      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th style={{ width: 90 }}>Loại</th><th className="left">Tên</th><th style={{ width: 70 }}>Số dòng</th><th className="left">Hóa đơn</th><th className="left">Xử lý</th></tr></thead>
          <tbody>
            {hien.map(row => <DongRaLoi key={row.key} row={row} banId={banId} onReload={onReload} />)}
          </tbody>
        </table>
      </div>

      {trangToi > 0 && (
        <div className="pager">
          <button className="btn-ghost btn-mini" disabled={trangHt === 0} onClick={() => setTrang(trangHt - 1)}>← Trước</button>
          <span>Trang {trangHt + 1}/{trangToi + 1}</span>
          <button className="btn-ghost btn-mini" disabled={trangHt >= trangToi} onClick={() => setTrang(trangHt + 1)}>Sau →</button>
        </div>
      )}
    </div>
  )
}

// ══════════════════ Bảng xem trước — Y CHANG file mẫu Bravo, đủ mọi cột, sửa tại ô ══════════════════
// Danh sách mã giao dịch (TransCode) cố định của Bravo — không phải danh mục nạp, chọn từ enum
const MA_GD_OPTS = [
  { v: '2100', label: '2100 · Mua trả CK' }, { v: '2101', label: '2101 · Mua công nợ (mặc định)' },
  { v: '2104', label: '2104 · Nhập khẩu' }, { v: '2105', label: '2105 · Trả tiền mặt' },
  { v: '2106', label: '2106 · Tạm ứng' }, { v: '2107', label: '2107 · NL hàng bán trả lại' },
  { v: '2108', label: '2108 · NL gửi bán' }, { v: '2109', label: '2109 · Nhập phế liệu' },
  { v: '2154', label: '2154 · Nhập thành phẩm' }, { v: '2199', label: '2199 · Khác' },
]

// Ô CHỌN TỪ DANH MỤC đã nạp (vật tư/đối tượng) — gõ để tìm, chọn thì tự điền các trường liên quan
function ComboDanhMuc({ loai, value, onChon, placeholder }) {
  const [q, setQ] = useState(value || '')
  const [goiY, setGoiY] = useState([])
  const [open, setOpen] = useState(false)
  const timer = useRef(null)
  useEffect(() => { setQ(value || '') }, [value])
  function onType(v) {
    setQ(v); clearTimeout(timer.current)
    if (v.trim().length < 1) { setGoiY([]); setOpen(false); return }
    timer.current = setTimeout(async () => {
      const r = await data.banGoiY(loai, v)
      setGoiY(r?.rows || []); setOpen(true)
    }, 250)
  }
  return (
    <div className="goi-y-wrap">
      <input className="tbl-inp" value={q} placeholder={placeholder}
        onChange={e => onType(e.target.value)}
        onFocus={() => goiY.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && goiY.length > 0 && (
        <div className="goi-y-pop">
          {goiY.map((g, i) => (
            <div key={i} className="goi-y-item" onMouseDown={() => { setQ(g.ma); setOpen(false); onChon(g) }}>
              <span>{g.ma} — {g.ten}{g.mst ? ` (${g.mst})` : ''}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const SO_FIELDS = new Set(['sluong', 'dgia', 'thtien'])
const READONLY_FIELDS = new Set(['so_phieu'])

// Mã lỗi tương ứng với TỪNG Ô (để tô đậm đúng ô gây lỗi, không chỉ tô cả dòng)
const LOI_THEO_TRUONG_DAU = { ma_doituong: 'THIEU_MA_DOITUONG' }
const LOI_THEO_TRUONG_CT = { ma_bravo: 'THIEU_MA_VATTU' }

const TRANG_BANG = 100
// Cột cho phép sửa hàng loạt (khớp whitelist phía DB)
const COT_SUA_LOAT_DAU = [
  { v: 'ma_gd', label: 'Mã giao dịch' }, { v: 'dk_co', label: 'Tk có' },
  { v: 'dk_no', label: 'Tk nợ' }, { v: 'loai_thue', label: 'Loại thuế' },
  { v: 'nhan_vien', label: 'Nhân viên' }, { v: 'bo_phan', label: 'Bộ phận' },
]
const COT_SUA_LOAT_CT = [
  { v: 'dk_no', label: 'Tk nợ' }, { v: 'dk_kho', label: 'Mã kho' }, { v: 'dvt', label: 'Đvt' },
]

function OBangTemplate({ cols, rows, onSua, loiCuaDong, loiTheoTruong, bang, banId, onReload }) {
  const [q, setQ] = useState('')
  const [locCot, setLocCot] = useState({})     // {nguon: text}
  const [chiLoi, setChiLoi] = useState(false)
  const [sort, setSort] = useState(null)
  const [trang, setTrang] = useState(0)
  const [chon, setChon] = useState(new Set())
  const [loatCot, setLoatCot] = useState('')
  const [loatGT, setLoatGT] = useState('')
  const [dangLoat, setDangLoat] = useState(false)

  const qkd = boDauTim(q)
  let loc = rows.filter(r => {
    if (chiLoi && loiCuaDong(r).length === 0) return false
    if (qkd && !cols.some(c => boDauTim(String(r[c.nguon] ?? '')).includes(qkd))) return false
    for (const [k, v] of Object.entries(locCot)) {
      if (v && !boDauTim(String(r[k] ?? '')).includes(boDauTim(v))) return false
    }
    return true
  })
  if (sort) {
    const { k, d } = sort
    const soCot = SO_FIELDS.has(k)
    loc = [...loc].sort((a, b) => soCot
      ? d * ((Number(a[k]) || 0) - (Number(b[k]) || 0))
      : d * String(a[k] ?? '').localeCompare(String(b[k] ?? ''), 'vi'))
  }
  const trangToi = Math.max(0, Math.ceil(loc.length / TRANG_BANG) - 1)
  const trangHt = Math.min(trang, trangToi)
  const hien = loc.slice(trangHt * TRANG_BANG, trangHt * TRANG_BANG + TRANG_BANG)

  function doiSort(k) { setSort(s => (s && s.k === k) ? (s.d === 1 ? { k, d: -1 } : null) : { k, d: 1 }) }
  function toggleChon(id) { const s = new Set(chon); s.has(id) ? s.delete(id) : s.add(id); setChon(s) }
  function chonTrangNay() {
    const du = hien.every(r => chon.has(r.id))
    const s = new Set(chon); for (const r of hien) du ? s.delete(r.id) : s.add(r.id); setChon(s)
  }

  async function ápLoat() {
    if (!loatCot) return
    const ids = chon.size ? [...chon] : null
    const soDong = chon.size || loc.length
    if (!confirm(`Đặt "${loatCot}" = "${loatGT}" cho ${chon.size ? `${chon.size} dòng đã chọn` : `TẤT CẢ ${loc.length} dòng`}?`)) return
    setDangLoat(true)
    const r = await data.banSuaLoat({ ban_id: banId, bang, cot: loatCot, gia_tri: loatGT, ids })
    setDangLoat(false)
    if (!r?.ok) { alert(r?.loi || 'Sửa hàng loạt lỗi'); return }
    setChon(new Set()); setLoatGT(''); onReload()
  }

  // Xuất đúng những gì đang nhìn thấy (sau lọc/sort) ra Excel
  async function xuatDangXem() {
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet(bang === 'me' ? 'Đầu phiếu' : 'Chi tiết lưới')
    ws.addRow(cols.map(c => c.ten_ky_thuat)); ws.addRow(cols.map(c => c.ten_viet || ''))
    for (const r of loc) ws.addRow(cols.map(c => r[c.nguon] ?? ''))
    const h1 = ws.getRow(1); h1.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    h1.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14213A' } } })
    cols.forEach((c, i) => ws.getColumn(i + 1).width = Math.max((c.ten_viet || '').length + 2, 12))
    ws.views = [{ state: 'frozen', ySplit: 2 }]
    const buf = await wb.xlsx.writeBuffer()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    a.download = `${bang === 'me' ? 'DauPhieu' : 'ChiTietLuoi'}-dangxem.xlsx`; a.click(); URL.revokeObjectURL(a.href)
  }

  const coLocCot = Object.values(locCot).some(Boolean)
  const cotLoat = bang === 'me' ? COT_SUA_LOAT_DAU : COT_SUA_LOAT_CT

  return (
    <div>
      <div className="bang-cong-cu">
        <input className="inp" style={{ maxWidth: 260 }} placeholder="Tìm nhanh toàn bảng…"
          value={q} onChange={e => { setQ(e.target.value); setTrang(0) }} />
        <button className={'subtab-btn' + (chiLoi ? ' on' : '')} onClick={() => { setChiLoi(v => !v); setTrang(0) }}>
          Chỉ dòng lỗi</button>
        {(q || coLocCot || chiLoi) && (
          <button className="btn-ghost btn-mini" onClick={() => { setQ(''); setLocCot({}); setChiLoi(false); setTrang(0) }}>Xóa lọc</button>
        )}
        <div style={{ flex: 1 }} />
        <span className="hint">{loc.length}/{rows.length} dòng{chon.size ? ` · chọn ${chon.size}` : ''}</span>
        <button className="btn-ghost btn-mini" onClick={xuatDangXem}>Xuất Excel</button>
      </div>

      <div className="bang-cong-cu">
        <span className="hint" style={{ fontWeight: 600 }}>Sửa hàng loạt:</span>
        <Sel value={loatCot} onChange={setLoatCot} options={[{ v: '', label: 'Chọn cột…' }, ...cotLoat]} />
        <input className="inp" style={{ maxWidth: 160 }} placeholder="Giá trị mới…" value={loatGT} onChange={e => setLoatGT(e.target.value)} />
        <button className="btn-ai btn-mini" onClick={ápLoat} disabled={!loatCot || dangLoat}>
          {dangLoat ? <Spin /> : `Áp cho ${chon.size ? chon.size + ' dòng chọn' : 'tất cả đang lọc'}`}</button>
      </div>

      <div className="tbl-wrap tbl-wrap-template">
        <table className="tbl tbl-template">
          <thead>
            <tr className="hd-ky-thuat">
              <th className="sticky-col col-tick"><input type="checkbox" checked={hien.length > 0 && hien.every(r => chon.has(r.id))} onChange={chonTrangNay} /></th>
              {cols.map(c => <th key={c.ten_ky_thuat}>{c.ten_ky_thuat}</th>)}
            </tr>
            <tr className="hd-viet">
              <th className="sticky-col col-tick" />
              {cols.map(c => (
                <th key={c.ten_ky_thuat + 'v'} className="sortable" onClick={() => doiSort(c.nguon)}>
                  {c.ten_viet}{sort?.k === c.nguon ? (sort.d === 1 ? ' ▲' : ' ▼') : ''}
                </th>
              ))}
            </tr>
            <tr className="hd-loc">
              <th className="sticky-col col-tick" />
              {cols.map(c => (
                <th key={c.ten_ky_thuat + 'f'}>
                  <input className="loc-inp" placeholder="lọc…" value={locCot[c.nguon] || ''}
                    onChange={e => { setLocCot({ ...locCot, [c.nguon]: e.target.value }); setTrang(0) }} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {hien.map(row => {
              const loi = loiCuaDong(row)
              return (
                <tr key={row.id} className={loi.length ? 'dong-loi' : ''}>
                  <td className="sticky-col col-tick">
                    <input type="checkbox" checked={chon.has(row.id)} onChange={() => toggleChon(row.id)} />
                  </td>
                  {cols.map(c => {
                    const val = row[c.nguon]
                    const soCot = SO_FIELDS.has(c.nguon)
                    const oLoi = loiTheoTruong[c.nguon] && loi.includes(loiTheoTruong[c.nguon])
                    const cls = (oLoi ? 'o-loi-dam ' : '') + (row.sua_tay ? 'sua-tay' : '')

                    if (READONLY_FIELDS.has(c.nguon)) return <td key={c.nguon} className={'o-readonly ' + cls}>{val}</td>
                    if (c.nguon === 'ma_doituong') return (
                      <td key={c.nguon} className={cls}>
                        <ComboDanhMuc loai="doituong" value={val} placeholder="Chọn đối tượng…"
                          onChon={g => onSua(row.id, { ma_doituong: g.ma, dia_chi: g.dia_chi })} />
                      </td>
                    )
                    if (c.nguon === 'ma_bravo') return (
                      <td key={c.nguon} className={cls}>
                        <ComboDanhMuc loai="vattu" value={val} placeholder="Chọn vật tư…"
                          onChon={g => onSua(row.id, { ma_bravo: g.ma, dvt: g.dvt, dk_no: g.tk, dk_kho: g.kho })} />
                      </td>
                    )
                    if (c.nguon === 'ma_gd') return (
                      <td key={c.nguon} className={cls}><Sel value={val || ''} onChange={v => onSua(row.id, { ma_gd: v })} options={MA_GD_OPTS} /></td>
                    )
                    return (
                      <td key={c.nguon} className={cls}>
                        <input key={c.nguon + '-' + val} className="tbl-inp" style={{ textAlign: soCot ? 'right' : 'left', fontFamily: soCot ? 'var(--mono)' : 'inherit' }}
                          defaultValue={val ?? ''}
                          onBlur={e => { const nv = e.target.value; if (nv !== String(val ?? '')) onSua(row.id, { [c.nguon]: nv }) }} />
                      </td>
                    )
                  })}
                </tr>
              )
            })}
            {hien.length === 0 && <tr><td colSpan={cols.length + 1} style={{ padding: 20, textAlign: 'center', color: 'var(--ink2)' }}>Không có dòng nào khớp bộ lọc.</td></tr>}
          </tbody>
        </table>
      </div>

      {trangToi > 0 && (
        <div className="pager">
          <button className="btn-ghost btn-mini" disabled={trangHt === 0} onClick={() => setTrang(trangHt - 1)}>← Trước</button>
          <span>Trang {trangHt + 1}/{trangToi + 1}</span>
          <button className="btn-ghost btn-mini" disabled={trangHt >= trangToi} onClick={() => setTrang(trangHt + 1)}>Sau →</button>
        </div>
      )}
    </div>
  )
}

// ══════════════════ Thống kê nhanh trong bàn — nhìn tổng quan, không phải bới tay ══════════════════
function TabThongKe({ banId }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    data.banThongKe(banId).then(r => { setRows(r?.rows || []); setLoading(false) })
  }, [banId])

  if (loading) return <div className="center-pad"><Spin /></div>
  const nhom = (k) => rows.filter(r => r.nhom === k)
  const ncc = [...nhom('ncc')].sort((a, b) => Number(b.tien) - Number(a.tien))
  const tongTien = ncc.reduce((s, r) => s + Number(r.tien || 0), 0)

  const Khoi = ({ tieu_de, ds, hienTien = true, thanh = false }) => (
    <div style={{ marginBottom: 16 }}>
      <div className="card-t">{tieu_de}</div>
      {ds.length === 0 ? <div className="hint">Không có dữ liệu.</div> : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th className="left">Tên</th><th>Số tờ</th>{hienTien && <th className="money">Tiền</th>}{thanh && <th className="left">Tỷ trọng</th>}</tr></thead>
            <tbody>
              {ds.map((r, i) => (
                <tr key={i}>
                  <td className="left">{LOI_LABEL[r.nhan] || r.nhan || '(trống)'}</td>
                  <td>{r.so_to}</td>
                  {hienTien && <td className="money">{money(r.tien)}</td>}
                  {thanh && (
                    <td className="left" style={{ minWidth: 140 }}>
                      <div className="tk-bar"><div className="tk-fill" style={{ width: `${tongTien ? Math.round(Number(r.tien) / tongTien * 100) : 0}%` }} /></div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )

  return (
    <div>
      <Khoi tieu_de="Theo loại phiếu" ds={nhom('loai_phieu')} />
      <Khoi tieu_de="Theo loại thuế" ds={nhom('thue')} />
      <Khoi tieu_de={`Nhà cung cấp (${ncc.length}) — xếp theo tiền`} ds={ncc.slice(0, 30)} thanh />
      <Khoi tieu_de="Theo mã lỗi còn tồn" ds={nhom('loi')} hienTien={false} />
    </div>
  )
}

function BangXemTruoc({ dong, ct, cauhinh, banId, onReload }) {
  const [tab, setTab] = useState('dau')
  const colsMe = cauhinh.filter(c => c.bang === 'me').sort((a, b) => a.thu_tu - b.thu_tu)
  const colsCon = cauhinh.filter(c => c.bang === 'con').sort((a, b) => a.thu_tu - b.thu_tu)

  async function suaDong(id, patch) {
    await data.banSuaDong({ ban_id: banId, id, patch }); onReload()
  }
  async function suaCt(id, patch) {
    const p2 = { ...patch }
    for (const k of Object.keys(p2)) if (SO_FIELDS.has(k)) p2[k] = Number(p2[k]) || 0
    await data.banSuaCt({ ban_id: banId, id, patch: p2 }); onReload()
  }

  return (
    <div>
      <div className="subtab">
        <button className={'subtab-btn' + (tab === 'dau' ? ' on' : '')} onClick={() => setTab('dau')}>Đầu phiếu ({dong.length})</button>
        <button className={'subtab-btn' + (tab === 'ct' ? ' on' : '')} onClick={() => setTab('ct')}>Chi tiết lưới ({ct.length})</button>
      </div>
      <div className="hint" style={{ marginBottom: 8 }}>Đủ {tab === 'dau' ? colsMe.length : colsCon.length} cột đúng như file sẽ xuất — kéo ngang để xem hết, bấm vào ô để sửa trực tiếp.</div>
      {tab === 'dau' && <OBangTemplate cols={colsMe} rows={dong} onSua={suaDong} loiCuaDong={r => r.loi_gop || r.loi || []} loiTheoTruong={LOI_THEO_TRUONG_DAU} bang="me" banId={banId} onReload={onReload} />}
      {tab === 'ct' && <OBangTemplate cols={colsCon} rows={ct} onSua={suaCt} loiCuaDong={r => r.loi || []} loiTheoTruong={LOI_THEO_TRUONG_CT} bang="ct" banId={banId} onReload={onReload} />}
    </div>
  )
}

// ══════════════════ Chi tiết 1 bàn — pipeline, thẻ số, rà lỗi, xem trước, xuất ══════════════════
function ChiTietBan({ banId, onDong }) {
  const [ban, setBan] = useState(null)
  const [dong, setDong] = useState([])
  const [ct, setCt] = useState([])
  const [cauhinh, setCauhinh] = useState([])
  const [loading, setLoading] = useState(true)
  const [dangChay, setDangChay] = useState(false)
  const [dangXuat, setDangXuat] = useState(false)
  const [msg, setMsg] = useState('')
  const [xemLog, setXemLog] = useState(false)
  const [logs, setLogs] = useState([])
  const [cheDoXem, setCheDoXem] = useState(null)   // null = tự động (còn lỗi→'loi', hết lỗi→'full')

  async function tai() {
    setLoading(true)
    const r = await data.banXem(banId)
    if (r?.ok) { setBan(r.ban); setDong(r.dong || []); setCt(r.ct || []); setCauhinh(r.cauhinh || []) }
    setLoading(false)
  }
  useEffect(() => { tai() }, [banId])

  async function chay() {
    setDangChay(true); setMsg('')
    const r = await data.banChay(banId)
    setDangChay(false)
    if (!r?.ok) { setMsg((r?.loi || 'Chạy máy lỗi') + (r?.chi_tiet ? ' — ' + r.chi_tiet : '')); return }
    tai()
  }

  // Dựng file Excel đúng mẫu Bravo (Đầu phiếu + Chi tiết lưới) từ dữ liệu bàn đã chốt
  async function dungFile(ExcelJS) {
    const cot = (bang) => cauhinh.filter(c => c.bang === bang).sort((a, b) => a.thu_tu - b.thu_tu)
    const ve = (ws, cols, rows) => {
      ws.addRow(cols.map(c => c.ten_ky_thuat)); ws.addRow(cols.map(c => c.ten_viet || ''))
      for (const r of rows) ws.addRow(cols.map(c => { const v = r[c.nguon]; return v == null ? '' : v }))
      const h1 = ws.getRow(1); h1.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      h1.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14213A' } }; c.alignment = { horizontal: 'center', vertical: 'middle' } })
      const h2 = ws.getRow(2); h2.font = { italic: true, color: { argb: 'FF6B7280' }, size: 9 }
      h2.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEAF6F4' } } })
      cols.forEach((c, i) => ws.getColumn(i + 1).width = Math.max((c.ten_viet || '').length + 2, 11))
      ws.views = [{ state: 'frozen', ySplit: 2 }]
    }
    const wb = new ExcelJS.Workbook()
    ve(wb.addWorksheet('Đầu phiếu'), cot('me'), dong)
    ve(wb.addWorksheet('Chi tiết lưới'), cot('con'), ct)
    return wb
  }

  async function xuat() {
    setDangXuat(true); setMsg('')
    const r = await data.banXuat(banId, 'Aroma')
    if (!r?.ok) { setDangXuat(false); setMsg(r?.loi || 'Xuất thất bại'); return }
    const ExcelJS = (await import('exceljs')).default
    const wb = await dungFile(ExcelJS)
    const buf = await wb.xlsx.writeBuffer()
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `BRAVO-PhieuNhapMua-${(ban?.ten || 'ban').replace(/\s+/g, '-')}.xlsx`; a.click()
    URL.revokeObjectURL(a.href)
    setDangXuat(false); setMsg('Đã xuất thành công — file đã tải về máy, kéo vào Bravo để Import.')
    tai()
  }

  async function taiLaiFile() {
    const ExcelJS = (await import('exceljs')).default
    const wb = await dungFile(ExcelJS)
    const buf = await wb.xlsx.writeBuffer()
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `BRAVO-PhieuNhapMua-${(ban?.ten || 'ban').replace(/\s+/g, '-')}.xlsx`; a.click()
    URL.revokeObjectURL(a.href)
  }

  async function moLai() {
    if (!confirm('Mở lại bàn để chỉnh sửa? Lô xuất trước sẽ được hủy (xuất lại sẽ cấp lô mới).')) return
    await data.banMoLai(banId); tai()
  }

  async function xemNhatKy() {
    const r = await data.banLog(banId)
    setLogs(r?.rows || []); setXemLog(true)
  }

  if (loading) return <div className="center-pad"><Spin /></div>
  if (!ban) return <div className="hint">Không tìm thấy bàn.</div>

  const nhom = nhomLoi(dong, ct)
  const coLoi = ban.tong_loi > 0
  const daXuat = ban.trang_thai === 'da_xuat'
  const chuaChay = !ban.chay_luc

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <button className="btn-ghost btn-mini" onClick={onDong}>← Danh sách bàn</button>
        <div style={{ flex: 1 }} />
        <button className="btn-ghost btn-mini" onClick={xemNhatKy}>Nhật ký</button>
        {daXuat && <button className="btn-ghost btn-mini" onClick={taiLaiFile}>Tải lại file</button>}
      </div>

      <div className="pipeline">
        <div className={'pipe-step' + (chuaChay ? ' now' : ' done')}><span className="n">1</span>Nạp</div>
        <div className={'pipe-arrow' + (!chuaChay ? ' done' : '')} />
        <div className={'pipe-step' + (chuaChay ? '' : ' done')}><span className="n">2</span>Chạy máy</div>
        <div className={'pipe-arrow' + (!chuaChay ? ' done' : '')} />
        <div className={'pipe-step' + (chuaChay ? '' : coLoi ? ' loi' : ' done')}><span className="n">3</span>Rà lỗi</div>
        <div className={'pipe-arrow' + (!chuaChay && !coLoi ? ' done' : '')} />
        <div className={'pipe-step' + (!chuaChay && !coLoi ? (daXuat ? ' done' : ' now') : '')}><span className="n">4</span>Sẵn sàng</div>
        <div className={'pipe-arrow' + (daXuat ? ' done' : '')} />
        <div className={'pipe-step' + (daXuat ? ' done' : '')}><span className="n">5</span>Đã xuất</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>{ban.ten}</h2>
        <span className={'ban-trangthai ' + ban.trang_thai}>{TRANG_THAI_LABEL[ban.trang_thai]}</span>
      </div>

      <div className="grid4" style={{ marginBottom: 14 }}>
        <div className="the-g"><div className="lab">Tổng tờ</div><div className="num">{ban.tong_to}</div></div>
        <div className={'the-g' + (coLoi ? ' warn' : '')}><div className="lab">Còn lỗi</div><div className="num">{ban.tong_loi}</div></div>
        <div className="the-g"><div className="lab">Tổng tiền</div><div className="num" style={{ fontSize: 21 }}>{money(ban.tong_tien)}</div></div>
        <div className="the-g"><div className="lab">Tổng thuế</div><div className="num" style={{ fontSize: 21 }}>{money(ban.tong_thue)}</div></div>
      </div>

      {chuaChay && (
        <div className="card" style={{ textAlign: 'center', padding: 34 }}>
          <div className="hint" style={{ marginBottom: 16, fontSize: 13 }}>Bàn đã tạo, chưa chạy máy phân loại. App sẽ tự đọc toàn bộ hóa đơn của kỳ, phân loại hàng hóa/chi phí, map định khoản + mã vật tư + mã đối tượng.</div>
          <button className="btn-ai" onClick={chay} disabled={dangChay}>{dangChay ? <Spin /> : 'Chạy máy phân loại'}</button>
          {msg && <div className="hint" style={{ marginTop: 14, color: 'var(--magenta)' }}>{msg}</div>}
        </div>
      )}

      {!chuaChay && (() => {
        const xem = cheDoXem ?? (coLoi ? 'loi' : 'full')
        return (
          <div className="card">
            <div className="subtab" style={{ marginBottom: 12 }}>
              <button className={'subtab-btn' + (xem === 'loi' ? ' on' : '')} onClick={() => setCheDoXem('loi')}>
                Rà lỗi {coLoi ? `(${ban.tong_loi})` : ''}</button>
              <button className={'subtab-btn' + (xem === 'full' ? ' on' : '')} onClick={() => setCheDoXem('full')}>Xem đầy đủ</button>
              <button className={'subtab-btn' + (xem === 'tk' ? ' on' : '')} onClick={() => setCheDoXem('tk')}>Thống kê</button>
            </div>
            {xem === 'loi' && (coLoi
              ? <KhoiLoi nhom={nhom} banId={banId} onReload={tai} />
              : <div className="hint" style={{ color: 'var(--green)' }}>✓ Đã hết lỗi, bàn sẵn sàng xuất.</div>)}
            {xem === 'full' && <BangXemTruoc dong={dong} ct={ct} cauhinh={cauhinh} banId={banId} onReload={tai} />}
            {xem === 'tk' && <TabThongKe banId={banId} />}
          </div>
        )
      })()}

      {!chuaChay && (
        <div className="card" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn-ghost" onClick={chay} disabled={dangChay}>{dangChay ? <Spin /> : 'Chạy lại'}</button>
          <div style={{ flex: 1 }} />
          {daXuat ? (
            <button className="btn-ghost" onClick={moLai}>Mở lại để sửa</button>
          ) : (
            <button className="btn-ai" onClick={xuat} disabled={coLoi || dangXuat} title={coLoi ? `Còn ${ban.tong_loi} lỗi` : ''}>
              {dangXuat ? <Spin /> : coLoi ? `Còn ${ban.tong_loi} lỗi, chưa thể xuất` : 'Xuất file Bravo'}
            </button>
          )}
          {msg && <div className="hint" style={{ width: '100%', color: msg.includes('thành công') ? 'var(--green)' : 'var(--magenta)' }}>{msg}</div>}
        </div>
      )}

      {xemLog && (
        <div className="drawer-bg" onClick={() => setXemLog(false)}>
          <div className="drawer" onClick={e => e.stopPropagation()} style={{ maxWidth: 480, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <b>Nhật ký bàn</b><button className="btn-ghost btn-mini" onClick={() => setXemLog(false)}>Đóng</button>
            </div>
            {logs.map(l => (
              <div key={l.id} className="log-item">
                <span className="luc">{new Date(l.luc).toLocaleString('vi-VN')}</span>
                <span className="hd">{l.hanh_dong}</span>
                <span style={{ flex: 1 }}>{l.chi_tiet}</span>
              </div>
            ))}
            {logs.length === 0 && <div className="hint">Chưa có nhật ký.</div>}
          </div>
        </div>
      )}
    </div>
  )
}

// ══════════════════ Danh sách bàn + tạo mới ══════════════════
const NGUON_LOC_TAB = [
  { v: 'ca_hai', label: 'Cả hai' },
  { v: 'thuong', label: 'Chỉ hóa đơn thường' },
  { v: 'mtt', label: 'Chỉ MTT' },
]

function DanhSachBan({ onChon }) {
  const [banList, setBanList] = useState([])
  const [kyOptions, setKyOptions] = useState([])
  const [kyChon, setKyChon] = useState([])
  const [ten, setTen] = useState('')
  const [nguonLoc, setNguonLoc] = useState('ca_hai')
  const [dangTao, setDangTao] = useState(false)
  const [loading, setLoading] = useState(true)

  async function tai() {
    setLoading(true)
    const [rb, rk] = await Promise.all([data.banList(), data.kyDem()])
    setBanList(rb?.rows || [])
    setKyOptions((rk?.rows || []).map(k => ({ ma_ky: k.ma_ky, nhan: `${k.ma_ky.slice(5, 7)}/${k.ma_ky.slice(0, 4)}`, so_to: k.so_to })))
    setLoading(false)
  }
  useEffect(() => { tai() }, [])

  async function tao() {
    if (!kyChon.length) return
    setDangTao(true)
    const r = await data.banTao({ ky_list: kyChon, ten: ten || undefined, nguon_loc: nguonLoc })
    setDangTao(false)
    if (r?.ok) onChon(r.ban.id)
  }

  async function xoaBan(b) {
    if (!confirm(`Xóa bàn "${b.ten}"? Không thể hoàn tác — các hóa đơn quay lại trạng thái chưa xử lý.`)) return
    const r = await data.banXoa(b.id)
    if (!r?.ok) { alert(r?.loi || 'Xóa bàn lỗi'); return }
    tai()
  }

  return (
    <div>
      <div className="card">
        <div className="card-t">Tạo bàn mới</div>
        <div className="grid4">
          <div style={{ gridColumn: 'span 2' }}>
            <label className="lbl">Kỳ</label>
            <KyPicker kyOptions={kyOptions} value={kyChon} onChange={setKyChon} />
          </div>
          <div><label className="lbl">Tên bàn (tùy chọn)</label>
            <input className="inp" value={ten} onChange={e => setTen(e.target.value)} placeholder="Tự đặt theo kỳ" /></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-ai" style={{ width: '100%' }} onClick={tao} disabled={!kyChon.length || dangTao}>
              {dangTao ? <Spin /> : 'Tạo bàn'}</button></div>
        </div>
        <div style={{ marginTop: 12 }}>
          <label className="lbl">Loại hóa đơn mua vào đưa vào bàn</label>
          <div style={{ display: 'flex', gap: 6 }}>
            {NGUON_LOC_TAB.map(t => (
              <button key={t.v} className={'subtab-btn' + (nguonLoc === t.v ? ' on' : '')} onClick={() => setNguonLoc(t.v)}>{t.label}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-t">Các bàn đã tạo</div>
        {loading && <div className="center-pad"><Spin /></div>}
        {!loading && banList.length === 0 && <div className="hint">Chưa có bàn nào. Chọn kỳ ở trên rồi bấm Tạo bàn.</div>}
        {banList.map(b => (
          <div key={b.id} className="ban-card" onClick={() => onChon(b.id)}>
            <div className="mid">
              <div className="ten">{b.ten}</div>
              <div className="meta">{b.tong_to} tờ · {money(b.tong_tien)} đ · tạo {dateVN(b.tao_luc)}</div>
            </div>
            <span className={'ban-trangthai ' + b.trang_thai}>
              {b.trang_thai === 'co_loi' ? `${b.tong_loi} lỗi` : TRANG_THAI_LABEL[b.trang_thai]}
            </span>
            <button className="btn-ghost btn-mini" style={{ color: 'var(--red)' }}
              onClick={e => { e.stopPropagation(); xoaBan(b) }}>Xóa</button>
          </div>
        ))}
      </div>
    </div>
  )
}

// ══════════════════ Vỏ ngoài ══════════════════
export default function BanKeToan() {
  const [banId, setBanId] = useState(null)
  return banId ? <ChiTietBan banId={banId} onDong={() => setBanId(null)} /> : <DanhSachBan onChon={setBanId} />
}
