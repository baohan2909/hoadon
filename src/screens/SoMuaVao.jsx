import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money, dateVN } from '../lib/fmt'
import { Sel, Chip, Spin } from '../lib/ui'
import BanKeToan from './somuavao/BanKeToan.jsx'
import BaoCaoThang from './somuavao/BaoCaoThang.jsx'

// Chip bấm nhanh Tk Nợ (dùng trong DrawerNCC — gắn luật định khoản cho NCC)
const TK_NO = [
  { v: '152', t: '152 · NVL' },
  { v: '1561', t: '1561 · Hàng hóa' },
  { v: '6428', t: '6428 · CP QLDN' },
  { v: '6417', t: '6417 · CP bán hàng' },
  { v: '642', t: '642 · QLDN' },
  { v: '242', t: '242 · CP trả trước' },
]
const LOAI_PHIEU = [
  { v: 'hang_hoa', label: 'Hàng hóa (phiếu nhập mua)' },
  { v: 'chi_phi', label: 'Chi phí (phiếu kế toán khác)' },
]
const TT_KIEM = {
  dang_hd: { t: 'Đang hoạt động', k: 'ok' },
  ngung_hd: { t: 'Ngừng hoạt động', k: 'err' },
  tam_ngung: { t: 'Tạm ngừng', k: 'warn' },
  chua_kiem: { t: 'Chưa kiểm', k: 'gray' },
}

function TabNCC() {
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const [sua, setSua] = useState(null)

  async function tai() {
    setLoading(true)
    const r = await data.nccList({ q, limit: 500 })
    if (!r || r.ok === false) { setMsg(r?.loi || 'Đọc NCC lỗi — đã chạy SQL 0.70 + dán hd-data v0.70 chưa?'); setRows([]); setLoading(false); return }
    setRows(r.rows || []); setLoading(false)
  }
  useEffect(() => { tai() }, [])

  async function dongBo() {
    setMsg('Đang đồng bộ NCC từ kho hóa đơn…')
    const r = await data.nccDongBo()
    if (!r || r.ok === false) { setMsg(r?.loi || 'Đồng bộ lỗi. Kiểm tra đã chạy SQL 0.70 + dán hd-data v0.70.'); return }
    setMsg(`Đã đồng bộ. ${r.so ?? 0} NCC.`); tai()
    setTimeout(() => setMsg(''), 3000)
  }

  return (
    <div>
      <div className="card">
        <div className="grid4">
          <div style={{ gridColumn: 'span 2' }}><label className="lbl">Tìm NCC</label>
            <input className="inp" value={q} onChange={e => setQ(e.target.value)} placeholder="tên NCC, MST…" /></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-ai" style={{ width: '100%' }} onClick={tai} disabled={loading}>{loading ? <Spin /> : 'Xem'}</button></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-ai" style={{ width: '100%' }} onClick={dongBo}>Đồng bộ từ kho</button></div>
        </div>
        {msg && <div className="hint" style={{ marginTop: 8 }}>{msg}</div>}
      </div>

      {rows.length > 0 && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th className="left">Nhà cung cấp</th><th>MST</th><th>Số HĐ</th>
                <th>Luật định khoản</th><th>Kiểm đối tác</th><th>Ngày kiểm</th><th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const kiem = TT_KIEM[r.tt_kiem] || TT_KIEM.chua_kiem
                return (
                  <tr key={r.mst}>
                    <td className="left" style={{ fontWeight: 600 }}>{r.ten}</td>
                    <td>{r.mst}</td>
                    <td>{money(r.so_hoa_don)}</td>
                    <td>{r.dk_no
                      ? <span style={{ fontFamily: 'var(--mono)' }}>{r.loai_phieu === 'chi_phi' ? 'CP' : 'HH'} · {r.dk_no}/{r.dk_co || '331'}{r.dk_kho ? ` · ${r.dk_kho}` : ''}</span>
                      : <span style={{ color: 'var(--magenta)' }}>chưa gắn</span>}</td>
                    <td><Chip kind={kiem.k}>{kiem.t}</Chip></td>
                    <td>{r.ngay_kiem ? dateVN(r.ngay_kiem) : '—'}</td>
                    <td><button className="btn-ghost btn-mini" onClick={() => setSua(r)}>Sửa</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {!loading && rows.length === 0 && <div className="hint">Chưa có NCC. Bấm <b>Đồng bộ từ kho</b> để sinh danh mục từ hóa đơn mua vào.</div>}

      {sua && <DrawerNCC ncc={sua} onClose={() => setSua(null)} onSaved={() => { setSua(null); tai() }} />}
    </div>
  )
}

function DrawerNCC({ ncc, onClose, onSaved }) {
  const [loai, setLoai] = useState(ncc.loai_phieu || 'hang_hoa')
  const [dkNo, setDkNo] = useState(ncc.dk_no || '')
  const [dkCo, setDkCo] = useState(ncc.dk_co || '331')
  const [dkKho, setDkKho] = useState(ncc.dk_kho || '')
  const [maGd, setMaGd] = useState(ncc.dk_ma_gd || (ncc.loai_phieu === 'chi_phi' ? '1309' : '2101'))
  const [ttKiem, setTtKiem] = useState(ncc.tt_kiem || 'chua_kiem')
  const [saving, setSaving] = useState(false)
  const [apMsg, setApMsg] = useState('')

  async function luuLuat() {
    setSaving(true)
    const r = await data.nccLuat({ mst: ncc.mst, loai_phieu: loai, dk_no: dkNo, dk_co: dkCo, dk_kho: loai === 'hang_hoa' ? dkKho : '', dk_ma_gd: maGd })
    setSaving(false); setApMsg(`Đã áp cho ${r?.ap ?? 0} hóa đơn của NCC này.`)
    setTimeout(onSaved, 900)
  }
  async function luuKiem(tt) {
    setTtKiem(tt)
    await data.nccKiem({ mst: ncc.mst, tt_kiem: tt })
    setApMsg('Đã lưu trạng thái + ngày kiểm hôm nay.')
    setTimeout(onSaved, 900)
  }
  // Mở trang tra cứu MST của Tổng cục Thuế (điền sẵn MST) để anh liếc rồi bấm trạng thái
  const traCuu = () => window.open(`https://tracuunnt.gdt.gov.vn/tcnnt/mstdn.jsp`, '_blank')

  return (
    <div className="drawer-bg" onClick={onClose}>
      <div className="drawer smv-drawer" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="drawer-hd">
          <div><b>{ncc.ten}</b><div style={{ fontSize: 12, color: 'var(--ink2)' }}>MST {ncc.mst} · {money(ncc.so_hoa_don)} hóa đơn</div></div>
          <button className="btn-ghost btn-mini" onClick={onClose}>Đóng</button>
        </div>
        <div className="smv-body">
          <div className="card-t" style={{ marginTop: 4 }}>Luật định khoản (áp mọi hóa đơn NCC)</div>
          <Sel value={loai} onChange={setLoai} options={LOAI_PHIEU} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0 6px' }}>
            {TK_NO.map(t => (
              <button key={t.v} className="btn-ghost btn-mini" onClick={() => setDkNo(t.v)}
                style={dkNo === t.v ? { borderColor: 'var(--teal)', color: 'var(--teal-deep)', fontWeight: 700 } : undefined}>{t.t}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}><label className="lbl">Tk Nợ</label><input className="inp" value={dkNo} onChange={e => setDkNo(e.target.value)} placeholder="152" /></div>
            <div style={{ flex: 1 }}><label className="lbl">Tk Có</label><input className="inp" value={dkCo} onChange={e => setDkCo(e.target.value)} placeholder="331" /></div>
            {loai === 'hang_hoa' && <div style={{ flex: 1 }}><label className="lbl">Kho</label><input className="inp" value={dkKho} onChange={e => setDkKho(e.target.value)} placeholder="KHONVL" /></div>}
            <div style={{ flex: 1 }}><label className="lbl">Mã GD</label><input className="inp" value={maGd} onChange={e => setMaGd(e.target.value)} placeholder="2101" /></div>
          </div>
          <button className="btn-ai" style={{ width: '100%', marginTop: 12 }} onClick={luuLuat} disabled={saving || !dkNo}>
            {saving ? <Spin /> : 'Lưu luật + áp cho mọi hóa đơn NCC'}</button>

          <div className="card-t" style={{ marginTop: 18 }}>Kiểm đối tác (rủi ro thuế)</div>
          <button className="btn-ghost" style={{ width: '100%', marginBottom: 8 }} onClick={traCuu}>
            Mở trang tra cứu MST (Tổng cục Thuế) →</button>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="btn-ghost btn-mini" onClick={() => luuKiem('dang_hd')} style={{ color: 'var(--green)' }}>✓ Đang hoạt động</button>
            <button className="btn-ghost btn-mini" onClick={() => luuKiem('tam_ngung')} style={{ color: 'var(--gold)' }}>⚠ Tạm ngừng</button>
            <button className="btn-ghost btn-mini" onClick={() => luuKiem('ngung_hd')} style={{ color: 'var(--red)' }}>✗ Ngừng hoạt động</button>
          </div>
          {apMsg && <div className="hint" style={{ marginTop: 10 }}>{apMsg}</div>}
        </div>
      </div>
    </div>
  )
}
function khongDau(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase()
}
function TabDanhMuc() {
  const [dem, setDem] = useState(null)
  const [msg, setMsg] = useState('')
  const [dangNap, setDangNap] = useState('')

  async function taiDem() { const r = await data.dmDem(); if (r?.ok) setDem(r) }
  useEffect(() => { taiDem() }, [])

  async function napFile(file, bang) {
    setDangNap(bang); setMsg(`Đang đọc ${file.name}…`)
    try {
      const XLSX = await import('xlsx')
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const wantVt = bang === 'vattu'
      let sheetName = wb.SheetNames.find(n => wantVt ? /vat\s*tu/i.test(khongDau(n)) : /doi\s*tuong/i.test(khongDau(n))) || wb.SheetNames[0]
      const ws = wb.Sheets[sheetName]
      const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null })
      const header = (aoa[1] || []).map(x => String(x ?? '').trim())
      const rows = []
      for (let i = 2; i < aoa.length; i++) {
        const r = aoa[i]; if (!r) continue
        const raw = {}; header.forEach((h, j) => { if (h) raw[h] = r[j] ?? null })
        if (bang === 'vattu') {
          const ma = r[2]; if (!ma) continue
          rows.push({ ma: String(ma).trim(), ten: r[0] ?? null, ten_kd: khongDau(r[0]), dvt: r[4] ?? null, tk: r[12] != null ? String(r[12]) : null, kho: r[14] ?? null, raw })
        } else {
          const ma = r[0]; if (!ma) continue
          rows.push({ ma: String(ma).trim(), ten: r[1] ?? null, ten_kd: khongDau(r[1]), mst: r[4] != null ? String(r[4]).trim() : null, dia_chi: r[3] ?? null, raw })
        }
      }
      if (!rows.length) { setMsg('Không đọc được dòng dữ liệu (header phải ở dòng 2).'); setDangNap(''); return }
      setMsg(`Đang nạp ${rows.length} dòng…`)
      const rr = await data.dmNap(bang, rows)
      setMsg(rr?.ok ? `Đã nạp ${rr.so} ${bang === 'vattu' ? 'vật tư' : 'đối tượng'}.` : (rr?.loi || 'Nạp lỗi.'))
      taiDem()
    } catch (e) { setMsg('Lỗi đọc file: ' + String(e).slice(0, 120)) }
    setDangNap('')
  }

  return (
    <div>
      <div className="card">
        <div className="card-t">Nạp danh mục Bravo</div>
        <div className="hint" style={{ marginBottom: 12 }}>
          Chọn đúng 2 file Bravo. App tự đọc (header ở dòng 2), chuẩn hóa không dấu để dò. Nạp lại lần sau cập nhật theo mã, không trùng.
        </div>
        <div className="grid4">
          <div style={{ gridColumn: 'span 2' }}>
            <label className="lbl">Danh mục VẬT TƯ</label>
            <label className="btn-ai" style={{ display: 'block', textAlign: 'center', cursor: 'pointer' }}>
              {dangNap === 'vattu' ? <Spin /> : 'Chọn file Danh mục vật tư'}
              <input type="file" accept=".xlsx,.xls" hidden onChange={e => e.target.files[0] && napFile(e.target.files[0], 'vattu')} />
            </label>
            <div className="hint" style={{ marginTop: 4 }}>Đã có: <b>{dem?.vattu ?? '…'}</b> vật tư</div>
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label className="lbl">Danh mục ĐỐI TƯỢNG (NCC)</label>
            <label className="btn-ai" style={{ display: 'block', textAlign: 'center', cursor: 'pointer' }}>
              {dangNap === 'doituong' ? <Spin /> : 'Chọn file Danh mục đối tượng'}
              <input type="file" accept=".xlsx,.xls" hidden onChange={e => e.target.files[0] && napFile(e.target.files[0], 'doituong')} />
            </label>
            <div className="hint" style={{ marginTop: 4 }}>Đã có: <b>{dem?.doituong ?? '…'}</b> đối tượng</div>
          </div>
        </div>
        {msg && <div className="hint" style={{ marginTop: 10, color: 'var(--teal-deep)' }}>{msg}</div>}
      </div>
    </div>
  )
}


// ══════════════════ VỎ MÀN ══════════════════
export default function SoMuaVao() {
  const [tab, setTab] = useState('ban')
  return (
    <div>
      <div className="cmdbar">
        <h1>Sổ mua vào</h1>
        <div className="sub">Bàn kế toán tháng · danh mục NCC &amp; Bravo · báo cáo đối chiếu — trung tâm thay nhập liệu Bravo</div>
      </div>
      <div className="tabs">
        <div className={'tab' + (tab === 'ban' ? ' on' : '')} onClick={() => setTab('ban')}>Bàn kế toán</div>
        <div className={'tab' + (tab === 'ncc' ? ' on' : '')} onClick={() => setTab('ncc')}>Danh mục NCC</div>
        <div className={'tab' + (tab === 'danhmuc' ? ' on' : '')} onClick={() => setTab('danhmuc')}>Danh mục Bravo</div>
        <div className={'tab' + (tab === 'baocao' ? ' on' : '')} onClick={() => setTab('baocao')}>Báo cáo tháng</div>
      </div>
      {tab === 'ban' && <BanKeToan />}
      {tab === 'ncc' && <TabNCC />}
      {tab === 'danhmuc' && <TabDanhMuc />}
      {tab === 'baocao' && <BaoCaoThang />}
    </div>
  )
}
