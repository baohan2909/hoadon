import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money, dateVN } from '../lib/fmt'
import { Sel, DateBox, Chip, Spin } from '../lib/ui'

// Chip bấm nhanh Tk Nợ (chỉnh trong 1 chạm). Chỉnh danh sách này khi cần TK khác.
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
const TT_DUYET = {
  moi: { t: 'Mới', k: 'gray' },
  auto: { t: '⚙ Tự động', k: '' },
  cho_duyet: { t: '⏳ Chờ duyệt', k: 'warn' },
  da_duyet: { t: '✓ Đã duyệt', k: 'ok' },
}
const TT_KIEM = {
  dang_hd: { t: 'Đang hoạt động', k: 'ok' },
  ngung_hd: { t: 'Ngừng hoạt động', k: 'err' },
  tam_ngung: { t: 'Tạm ngừng', k: 'warn' },
  chua_kiem: { t: 'Chưa kiểm', k: 'gray' },
}

function kyNay() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// ══════════════════ TAB 1: SỔ & PHÂN LOẠI ══════════════════
function TabSo() {
  const [ky, setKy] = useState('')
  const [q, setQ] = useState('')
  const [locDuyet, setLocDuyet] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [chon, setChon] = useState(new Set())
  const [sua, setSua] = useState(null)   // dòng đang mở sửa định khoản
  const [msg, setMsg] = useState('')
  const [loi, setLoi] = useState('')

  async function tai() {
    setLoading(true); setChon(new Set()); setLoi('')
    const r = await data.smvList({ ky, q, tt_duyet: locDuyet, limit: 300 })
    if (!r || r.ok === false) { setLoi(r?.loi || 'Không đọc được dữ liệu. Kiểm tra đã chạy SQL 0.70 + dán hd-data v0.70 chưa.'); setRows([]); setLoading(false); return }
    setRows(r.rows || [])
    if ((r.rows || []).length === 0 && r.tong_mua != null)
      setLoi(r.tong_mua === 0 ? 'Kho chưa có hóa đơn mua vào nào. Vào Tải hóa đơn kéo hóa đơn về trước.' : `Bộ lọc không khớp tờ nào (kho có ${r.tong_mua} hóa đơn mua). Thử xóa ô Kỳ để xem tất cả.`)
    setLoading(false)
  }
  useEffect(() => { tai() }, [])

  const dem = {
    tong: rows.length,
    chuaphanloai: rows.filter(r => !r.loai_phieu).length,
    choduyet: rows.filter(r => r.tt_duyet === 'cho_duyet' || r.tt_duyet === 'auto').length,
  }

  function toggle(id) {
    const s = new Set(chon); s.has(id) ? s.delete(id) : s.add(id); setChon(s)
  }
  function toggleAll() {
    if (chon.size === rows.length) setChon(new Set())
    else setChon(new Set(rows.map(r => r.id)))
  }

  async function duyet(ids) {
    if (!ids.length) return
    setMsg('Đang duyệt…')
    await data.smvDuyet(ids)
    setMsg(`Đã duyệt ${ids.length} tờ.`); setChon(new Set()); tai()
    setTimeout(() => setMsg(''), 2500)
  }

  return (
    <div>
      <div className="card">
        <div className="grid4">
          <div><label className="lbl">Kỳ (trống = tất cả)</label>
            <input className="inp" value={ky} onChange={e => setKy(e.target.value)} placeholder="vd 2026-08 · để trống xem tất cả" /></div>
          <div><label className="lbl">Tìm NCC / số HĐ</label>
            <input className="inp" value={q} onChange={e => setQ(e.target.value)} placeholder="tên NCC, số HĐ, MST…" /></div>
          <div><label className="lbl">Trạng thái</label>
            <Sel value={locDuyet} onChange={setLocDuyet} placeholder="Tất cả"
              options={[{ v: '', label: 'Tất cả' }, { v: 'moi', label: 'Mới' }, { v: 'auto', label: 'Tự động' },
                { v: 'cho_duyet', label: 'Chờ duyệt' }, { v: 'da_duyet', label: 'Đã duyệt' }]} /></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-ai" style={{ width: '100%' }} onClick={tai} disabled={loading}>
              {loading ? <Spin /> : 'Xem sổ'}</button></div>
        </div>
        {rows.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
            <Chip kind="gray">Tổng: <b style={{ marginLeft: 4 }}>{dem.tong}</b></Chip>
            {dem.chuaphanloai > 0 && <Chip kind="warn">Chưa phân loại: <b style={{ marginLeft: 4 }}>{dem.chuaphanloai}</b></Chip>}
            {dem.choduyet > 0 && <Chip>Chờ/tự động: <b style={{ marginLeft: 4 }}>{dem.choduyet}</b></Chip>}
            <div style={{ flex: 1 }} />
            {chon.size > 0 && (
              <button className="btn-teal btn-mini" onClick={() => duyet([...chon])}>Duyệt {chon.size} tờ đã chọn</button>
            )}
            {msg && <span className="hint">{msg}</span>}
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th><input type="checkbox" checked={chon.size === rows.length && rows.length > 0} onChange={toggleAll} /></th>
                <th>Ngày</th><th className="left">Nhà cung cấp</th><th>Số HĐ</th>
                <th>Chưa thuế</th><th>Thuế</th>
                <th>Loại phiếu</th><th>Định khoản</th><th>Trạng thái</th><th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td><input type="checkbox" checked={chon.has(r.id)} onChange={() => toggle(r.id)} /></td>
                  <td>{dateVN(r.tdlap)}</td>
                  <td className="left">
                    <div style={{ fontWeight: 600 }}>{r.nbten}</div>
                    <div style={{ fontSize: 11, color: 'var(--ink2)' }}>{r.nbmst}</div>
                  </td>
                  <td>{r.khmshdon}{r.khhdon}·{r.shdon}</td>
                  <td className="money">{money(r.tgtcthue)}</td>
                  <td className="money">{money(r.tgtthue)}</td>
                  <td>{r.loai_phieu ? (r.loai_phieu === 'hang_hoa' ? 'Hàng hóa' : 'Chi phí') : <span style={{ color: 'var(--magenta)' }}>—</span>}</td>
                  <td>
                    {r.dk_no ? <span style={{ fontFamily: 'var(--mono)' }}>{r.dk_no}/{r.dk_co || '331'}{r.dk_kho ? ` · ${r.dk_kho}` : ''}</span>
                      : <span style={{ color: 'var(--ink2)' }}>chưa gắn</span>}
                  </td>
                  <td><Chip kind={(TT_DUYET[r.tt_duyet] || TT_DUYET.moi).k}>{(TT_DUYET[r.tt_duyet] || TT_DUYET.moi).t}</Chip></td>
                  <td><button className="btn-ghost btn-mini" onClick={() => setSua(r)}>Định khoản</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && rows.length === 0 && (
        <div className="hint" style={{ color: loi ? 'var(--magenta)' : undefined }}>
          {loi || 'Kỳ này chưa có hóa đơn mua vào. Đổi kỳ hoặc tải hóa đơn trước.'}
        </div>
      )}

      {sua && <DrawerDinhKhoan row={sua} onClose={() => setSua(null)} onSaved={() => { setSua(null); tai() }} />}
    </div>
  )
}

// Ngăn kéo sửa định khoản 1 tờ + tùy chọn nhớ luật NCC
function DrawerDinhKhoan({ row, onClose, onSaved }) {
  const [loai, setLoai] = useState(row.loai_phieu || 'hang_hoa')
  const [dkNo, setDkNo] = useState(row.dk_no || '')
  const [dkCo, setDkCo] = useState(row.dk_co || '331')
  const [dkKho, setDkKho] = useState(row.dk_kho || '')
  const [maGd, setMaGd] = useState(row.dk_ma_gd || (row.loai_phieu === 'chi_phi' ? '1309' : '2101'))
  const [nhoLuat, setNhoLuat] = useState(true)
  const [saving, setSaving] = useState(false)

  async function luu() {
    setSaving(true)
    await data.smvDinhKhoan({
      id: row.id, mst: row.nbmst, loai_phieu: loai,
      dk_no: dkNo, dk_co: dkCo, dk_kho: loai === 'hang_hoa' ? dkKho : '', dk_ma_gd: maGd,
      nho_luat: nhoLuat,
    })
    setSaving(false); onSaved()
  }

  return (
    <div className="drawer-bg" onClick={onClose}>
      <div className="drawer smv-drawer" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="drawer-hd">
          <div><b>Định khoản hóa đơn</b><div style={{ fontSize: 12, color: 'var(--ink2)' }}>{row.nbten} · {row.khmshdon}{row.khhdon}·{row.shdon}</div></div>
          <button className="btn-ghost btn-mini" onClick={onClose}>Đóng</button>
        </div>
        <div className="smv-body">
          <label className="lbl">Loại phiếu</label>
          <Sel value={loai} onChange={setLoai} options={LOAI_PHIEU} />

          <label className="lbl" style={{ marginTop: 12 }}>Tk Nợ</label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
            {TK_NO.map(t => (
              <button key={t.v} className={'btn-ghost btn-mini' + (dkNo === t.v ? ' on-teal' : '')}
                onClick={() => setDkNo(t.v)} style={dkNo === t.v ? { borderColor: 'var(--teal)', color: 'var(--teal-deep)', fontWeight: 700 } : undefined}>
                {t.t}</button>
            ))}
          </div>
          <input className="inp" value={dkNo} onChange={e => setDkNo(e.target.value)} placeholder="Tk Nợ (vd 152)" />

          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <div style={{ flex: 1 }}><label className="lbl">Tk Có</label>
              <input className="inp" value={dkCo} onChange={e => setDkCo(e.target.value)} placeholder="331" /></div>
            {loai === 'hang_hoa' && (
              <div style={{ flex: 1 }}><label className="lbl">Mã kho</label>
                <input className="inp" value={dkKho} onChange={e => setDkKho(e.target.value)} placeholder="KHONVL" /></div>
            )}
            <div style={{ flex: 1 }}><label className="lbl">Mã giao dịch</label>
              <input className="inp" value={maGd} onChange={e => setMaGd(e.target.value)} placeholder={loai === 'chi_phi' ? '1309' : '2101'} /></div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={nhoLuat} onChange={e => setNhoLuat(e.target.checked)} />
            Nhớ luật này cho <b>mọi hóa đơn của {row.nbten}</b> (gõ 1 lần, áp mãi)
          </label>

          <button className="btn-ai" style={{ width: '100%', marginTop: 16 }} onClick={luu} disabled={saving || !dkNo}>
            {saving ? <Spin /> : 'Lưu định khoản'}</button>
        </div>
      </div>
    </div>
  )
}

// ══════════════════ TAB 2: DANH MỤC NCC ══════════════════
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
            <button className="btn-gold" style={{ width: '100%' }} onClick={dongBo}>Đồng bộ từ kho</button></div>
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
          <button className="btn-teal" style={{ width: '100%', marginTop: 12 }} onClick={luuLuat} disabled={saving || !dkNo}>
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

// ══════════════════ TAB 3: XUẤT BRAVO ══════════════════
// Xây 1 sheet từ cấu hình cột: dòng1 tên kỹ thuật, dòng2 tiếng Việt, dữ liệu từ dòng 3.
function buildSheet(XLSX, cols, dataRows) {
  const aoa = []
  aoa.push(cols.map(c => c.ten_ky_thuat))
  aoa.push(cols.map(c => c.ten_viet || ''))
  for (const r of dataRows) aoa.push(cols.map(c => r[c.nguon] ?? ''))
  return XLSX.utils.aoa_to_sheet(aoa)
}

// Gom hóa đơn → hàng mẹ + hàng con theo cấu hình, cho 1 loại phiếu
function ganDuLieu(hoadon, hangTheoHd, mahangMap, loai) {
  // loai: 'hang_hoa'→nhap_mua ; 'chi_phi'→ke_toan_khac
  const dsHd = hoadon.filter(h => (loai === 'hang_hoa' ? h.loai_phieu === 'hang_hoa' : h.loai_phieu === 'chi_phi'))
  const me = [], con = []
  const yymm = (d) => { const s = String(d || '').slice(0, 7); return s.slice(2, 4) + s.slice(5, 7) }
  const prefix = loai === 'hang_hoa' ? 'NM' : 'PK'
  let stt = 0
  const soPhieuMap = {}
  for (const h of dsHd) {
    stt++
    const so_phieu = `${prefix}${yymm(h.tdlap)}-${String(stt).padStart(6, '0')}`
    soPhieuMap[h.id] = so_phieu
    const dien_giai = loai === 'hang_hoa' ? 'Mua hàng' : 'Chi phí'
    me.push({
      tdlap: dateVN(h.tdlap), so_phieu, nbmst: h.nbmst, nbten: h.nbten, dia_chi: '',
      dien_giai, currency: 'VND', stt,
    })
    const dsHang = hangTheoHd[h.id] || []
    if (loai === 'hang_hoa' && dsHang.length) {
      for (const hg of dsHang) {
        const key = `${h.nbmst}||${(hg.ten || '').trim().toLowerCase()}`
        const mh = mahangMap[key]
        const thue = hg.ts ? Math.round((Number(hg.thtien) || 0) * (parseFloat(hg.ts) || 0) / 100) : 0
        con.push({
          ma_bravo: mh?.ma_bravo || '', ten_hang: hg.ten, dvt: mh?.dvt || '',
          sluong: hg.sluong, dgia: hg.dgia, thtien: hg.thtien,
          dk_no: h.dk_no || '152', dk_co: h.dk_co || '331', dk_kho: h.dk_kho || '',
          ts: hg.ts || '', tien_thue: thue, tk_thue_no: '1331', tk_thue_co: '331',
          tdlap: dateVN(h.tdlap), shdon: h.shdon, khieu: `${h.khmshdon || ''}${h.khhdon || ''}`, stt,
        })
      }
    } else {
      // chi phí (hoặc hàng hóa thiếu dòng): 1 dòng tổng
      con.push({
        dk_ma_gd: h.dk_ma_gd || (loai === 'hang_hoa' ? '2101' : '1309'),
        dk_no: h.dk_no || (loai === 'hang_hoa' ? '152' : '6428'), dk_co: h.dk_co || '331',
        nbmst: h.nbmst, thtien: h.tgtcthue, ten_hang: dien_giai,
        ma_bravo: '', dvt: '', sluong: 1, dgia: h.tgtcthue,
        ts: '', tien_thue: h.tgtthue, tk_thue_no: '1331', tk_thue_co: '331',
        tdlap: dateVN(h.tdlap), shdon: h.shdon, khieu: `${h.khmshdon || ''}${h.khhdon || ''}`, stt,
      })
    }
  }
  return { me, con, soPhieuMap, dsHd }
}

function TabXuat() {
  const [ky, setKy] = useState('')
  const [loading, setLoading] = useState(false)
  const [batches, setBatches] = useState([])
  const [msg, setMsg] = useState('')
  const [loi, setLoi] = useState('')

  async function taiBatch() {
    const r = await data.xuatBatchList()
    setBatches(r?.rows || [])
  }
  useEffect(() => { taiBatch() }, [])

  async function xuat() {
    setLoading(true); setMsg('Đang lấy dữ liệu…'); setLoi('')
    const r = await data.xuatData(ky)
    if (!r || r.ok === false) { setLoi(r?.loi || 'Lấy dữ liệu lỗi.'); setLoading(false); return }
    const { hoadon = [], hang = [], mahang = [], cauhinh = [] } = r
    if (!hoadon.length) { setLoi('Không có hóa đơn nào ĐÃ DUYỆT & chưa xuất. Vào tab Sổ để phân loại + duyệt trước.'); setLoading(false); return }

    const { default: XLSX } = await import('xlsx')
    // gom dòng hàng theo hóa đơn
    const hangTheoHd = {}
    for (const h of hang) (hangTheoHd[h.hoadon_id] ||= []).push(h)
    const mahangMap = {}
    for (const m of mahang) mahangMap[`${m.nbmst}||${(m.ten_hang || '').trim().toLowerCase()}`] = m
    // cấu hình cột theo loại/bảng
    const cot = (loai, bang) => cauhinh.filter(c => c.loai === loai && c.bang === bang).sort((a, b) => a.thu_tu - b.thu_tu)

    const np = ganDuLieu(hoadon, hangTheoHd, mahangMap, 'hang_hoa')
    const kk = ganDuLieu(hoadon, hangTheoHd, mahangMap, 'chi_phi')

    const files = []
    if (np.dsHd.length) {
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, buildSheet(XLSX, cot('nhap_mua', 'me'), np.me), 'Bảng mẹ')
      XLSX.utils.book_append_sheet(wb, buildSheet(XLSX, cot('nhap_mua', 'con'), np.con), 'Bảng con')
      XLSX.writeFile(wb, `BRAVO-1-PhieuNhapMua-${ky || 'all'}.xlsx`)
      files.push('phiếu nhập mua')
    }
    if (kk.dsHd.length) {
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, buildSheet(XLSX, cot('ke_toan_khac', 'me'), kk.me), 'Bảng mẹ')
      XLSX.utils.book_append_sheet(wb, buildSheet(XLSX, cot('ke_toan_khac', 'con'), kk.con), 'Bảng con')
      XLSX.writeFile(wb, `BRAVO-2-KeToanKhac-${ky || 'all'}.xlsx`)
      files.push('phiếu kế toán khác')
    }

    // ghi nhận đã xuất
    const soPhieuMap = { ...np.soPhieuMap, ...kk.soPhieuMap }
    const tongTien = hoadon.reduce((s, h) => s + (Number(h.tgtcthue) || 0), 0)
    const tongThue = hoadon.reduce((s, h) => s + (Number(h.tgtthue) || 0), 0)
    await data.xuatGhi({ ky, loai: 'ca_hai', so_phieu_map: soPhieuMap, tong_tien: tongTien, tong_thue: tongThue })
    setMsg(`Đã xuất ${files.join(' + ')} · ${hoadon.length} tờ. File đã tải về máy. Kéo vào Bravo để Import.`)
    setLoading(false); taiBatch()
  }

  async function huy(id) {
    if (!confirm('Hủy lô này? Các tờ sẽ được bỏ đánh dấu "đã xuất" để xuất lại.')) return
    await data.xuatBatchHuy(id); taiBatch()
  }

  return (
    <div>
      <div className="card">
        <div className="grid4">
          <div><label className="lbl">Kỳ (trống = tất cả tờ đã duyệt)</label>
            <input className="inp" value={ky} onChange={e => setKy(e.target.value)} placeholder="vd 2026-08" /></div>
          <div style={{ gridColumn: 'span 2' }}><label className="lbl">&nbsp;</label>
            <button className="btn-ai" style={{ width: '100%' }} onClick={xuat} disabled={loading}>
              {loading ? <Spin /> : 'Sinh file nạp Bravo (2 file)'}</button></div>
        </div>
        <div className="hint" style={{ marginTop: 8 }}>
          Chỉ xuất tờ đã <b>phân loại + duyệt</b> (tab Sổ). Sinh 2 file: <b>BRAVO-1</b> (hàng hóa → phiếu nhập mua) và <b>BRAVO-2</b> (chi phí → phiếu kế toán khác). Tờ đã xuất được đánh dấu, không xuất trùng.
        </div>
        {msg && <div className="hint" style={{ marginTop: 8, color: 'var(--green)' }}>{msg}</div>}
        {loi && <div className="hint" style={{ marginTop: 8, color: 'var(--magenta)' }}>{loi}</div>}
      </div>

      <div className="card">
        <div className="card-t">Nhật ký xuất</div>
        {batches.length === 0 && <div className="hint">Chưa có lô xuất nào.</div>}
        {batches.length > 0 && (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Thời gian</th><th>Kỳ</th><th>Số tờ</th><th>Tổng tiền</th><th>Tổng thuế</th><th>Trạng thái</th><th></th></tr></thead>
              <tbody>
                {batches.map(b => (
                  <tr key={b.id} style={b.da_huy ? { opacity: .5 } : undefined}>
                    <td>{dateVN(b.tao_luc)}</td>
                    <td>{b.ky || '—'}</td>
                    <td>{b.so_to}</td>
                    <td className="money">{money(b.tong_tien)}</td>
                    <td className="money">{money(b.tong_thue)}</td>
                    <td>{b.da_huy ? <Chip kind="gray">Đã hủy</Chip> : <Chip kind="ok">Đã xuất</Chip>}</td>
                    <td>{!b.da_huy && <button className="btn-ghost btn-mini" onClick={() => huy(b.id)}>Hủy để xuất lại</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}


export default function SoMuaVao() {
  const [tab, setTab] = useState('so')
  return (
    <div>
      <div className="cmdbar">
        <h1>Sổ mua vào</h1>
        <div className="sub">Phân loại · định khoản tự động theo NCC · kiểm đối tác · xuất file nạp Bravo</div>
      </div>
      <div className="tabs">
        <div className={'tab' + (tab === 'so' ? ' on' : '')} onClick={() => setTab('so')}>Sổ &amp; phân loại</div>
        <div className={'tab' + (tab === 'ncc' ? ' on' : '')} onClick={() => setTab('ncc')}>Danh mục NCC</div>
        <div className={'tab' + (tab === 'xuat' ? ' on' : '')} onClick={() => setTab('xuat')}>Xuất Bravo</div>
      </div>
      {tab === 'so' && <TabSo />}
      {tab === 'ncc' && <TabNCC />}
      {tab === 'xuat' && <TabXuat />}
    </div>
  )
}
