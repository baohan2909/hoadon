import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money } from '../lib/fmt'
import { Chip, Spin } from '../lib/ui'

// Tính HẠN NỘP tờ khai GTGT từ khoảng kỳ:
//  - Kê khai THÁNG  → hạn = ngày 20 của tháng liền sau kỳ
//  - Kê khai QUÝ    → hạn = ngày cuối của tháng đầu quý sau (30/4, 31/7, 31/10, 31/1)
// Phân biệt tháng/quý theo độ dài khoảng kỳ.
function hanNop(tu, den) {
  if (!tu || !den) return null
  const d0 = new Date(tu), d1 = new Date(den)
  const days = (d1 - d0) / 86400000
  const laQuy = days > 75
  let h
  if (laQuy) {
    // tháng đầu quý sau = tháng của den + 1 (den là cuối quý) → ngày cuối tháng đó
    const y = d1.getFullYear(), m = d1.getMonth() + 1 // 0-based +1 = tháng kế
    h = new Date(y, m + 1, 0) // ngày 0 của (m+1) = cuối tháng m
  } else {
    const y = d1.getFullYear(), m = d1.getMonth() + 1
    h = new Date(y, m, 20)
  }
  return { han: h, laQuy }
}
const fmtD = (d) => d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : '—'

const emptyEdit = { ra_cthue: '', ra_thue: '', vao_cthue: '', vao_thue: '', ghi_chu: '' }
const num = (v) => Number(String(v).replace(/[^\d-]/g, '')) || 0
const lech = (a, b) => Math.round((Number(a) || 0) - (Number(b) || 0))

export default function DoiChieuToKhai() {
  const [loading, setLoading] = useState(true)
  const [thuc, setThuc] = useState([])   // [{ma_ky, ra_cthue, ra_thue, vao_cthue, vao_thue, so_ra, so_vao}]
  const [tokhai, setTokhai] = useState({}) // ma_ky → row
  const [ky, setKy] = useState([])       // [{ma_ky, tu_ngay, den_ngay, trang_thai}]
  const [edit, setEdit] = useState(null) // ma_ky đang sửa
  const [form, setForm] = useState(emptyEdit)
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    const r = await data.doiChieu()
    setLoading(false)
    if (!r.ok) return
    const mThuc = {}; for (const t of (r.thuc || [])) mThuc[t.ma_ky] = t
    const mTk = {}; for (const t of (r.tokhai || [])) mTk[t.ma_ky] = t
    // Hợp nhất theo mã kỳ: ưu tiên danh sách kỳ chính thức, bổ sung kỳ chỉ có trong hóa đơn
    const dsKy = [...(r.ky || [])]
    const coKy = new Set(dsKy.map(k => k.ma_ky))
    for (const t of (r.thuc || [])) if (!coKy.has(t.ma_ky)) dsKy.push({ ma_ky: t.ma_ky, tu_ngay: null, den_ngay: null })
    dsKy.sort((a, b) => (a.ma_ky < b.ma_ky ? 1 : -1))
    setThuc(dsKy.map(k => ({ ...(mThuc[k.ma_ky] || { ma_ky: k.ma_ky, ra_cthue: 0, ra_thue: 0, vao_cthue: 0, vao_thue: 0, so_ra: 0, so_vao: 0 }), _ky: k })))
    setTokhai(mTk)
    setKy(dsKy)
  }
  useEffect(() => { load() }, [])

  function moSua(ma_ky) {
    const t = tokhai[ma_ky] || emptyEdit
    setForm({ ra_cthue: t.ra_cthue || '', ra_thue: t.ra_thue || '', vao_cthue: t.vao_cthue || '', vao_thue: t.vao_thue || '', ghi_chu: t.ghi_chu || '' })
    setEdit(ma_ky)
  }
  async function luu() {
    setSaving(true)
    const r = await data.tkSave({ ma_ky: edit, ra_cthue: num(form.ra_cthue), ra_thue: num(form.ra_thue), vao_cthue: num(form.vao_cthue), vao_thue: num(form.vao_thue), ghi_chu: form.ghi_chu })
    setSaving(false)
    if (!r.ok) { alert('Lưu lỗi: ' + (r.chi_tiet || r.loi || '')); return }
    setEdit(null); load()
  }

  const today = new Date(); today.setHours(0, 0, 0, 0)

  return (
    <div>
      <div className="cmdbar">
        <h1>Đối chiếu tờ khai & Hạn nộp</h1>
        <div className="sub">So số liệu tờ khai GTGT đã nộp với thực tế hóa đơn theo kỳ · nhắc hạn nộp</div>
      </div>

      <div className="card">
        <div className="small muted" style={{ marginBottom: 10 }}>
          Nhập số liệu tờ khai 01/GTGT anh đã nộp cho từng kỳ. App so với tổng thực tế từ hóa đơn → phần <b style={{ color: 'var(--magenta)' }}>lệch</b> tô đỏ để anh rà trước khi cơ quan thuế đối chiếu.
        </div>
        {loading ? <div className="center-pad"><Spin /></div> : thuc.length === 0 ? (
          <div className="center-pad">Chưa có kỳ nào. Vào <b>Kỳ kê khai</b> tạo kỳ + gán kỳ cho hóa đơn trước.</div>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="left">Kỳ</th>
                  <th>Hạn nộp</th>
                  <th className="money">Đầu ra · thực tế</th>
                  <th className="money">Đầu ra · tờ khai</th>
                  <th className="money">Lệch ra</th>
                  <th className="money">Đầu vào · thực tế</th>
                  <th className="money">Đầu vào · tờ khai</th>
                  <th className="money">Lệch vào</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {thuc.map((r) => {
                  const tk = tokhai[r.ma_ky]
                  const h = hanNop(r._ky?.tu_ngay, r._ky?.den_ngay)
                  const conLai = h ? Math.round((h.han - today) / 86400000) : null
                  const raTT = (Number(r.ra_cthue) || 0) + (Number(r.ra_thue) || 0)
                  const vaoTT = (Number(r.vao_cthue) || 0) + (Number(r.vao_thue) || 0)
                  const raTK = tk ? (Number(tk.ra_cthue) || 0) + (Number(tk.ra_thue) || 0) : null
                  const vaoTK = tk ? (Number(tk.vao_cthue) || 0) + (Number(tk.vao_thue) || 0) : null
                  const lRa = raTK == null ? null : lech(raTT, raTK)
                  const lVao = vaoTK == null ? null : lech(vaoTT, vaoTK)
                  const cell = (v) => v == null ? <span className="muted">—</span> : (v === 0 ? <Chip kind="ok">0</Chip> : <b style={{ color: 'var(--magenta)' }}>{money(v)}</b>)
                  return (
                    <tr key={r.ma_ky}>
                      <td className="left"><b>{r.ma_ky}</b><div className="small muted">{money(r.so_ra)} ra · {money(r.so_vao)} vào</div></td>
                      <td>
                        {h ? (
                          <>
                            <div className="small">{fmtD(h.han)}</div>
                            {conLai != null && (conLai < 0
                              ? <Chip kind="err">quá {Math.abs(conLai)} ngày</Chip>
                              : conLai <= 7 ? <Chip kind="warn">còn {conLai} ngày</Chip>
                              : <Chip kind="gray">còn {conLai} ngày</Chip>)}
                          </>
                        ) : <span className="muted small">—</span>}
                      </td>
                      <td className="money">{money(raTT)}</td>
                      <td className="money">{raTK == null ? <span className="muted">chưa nhập</span> : money(raTK)}</td>
                      <td className="money">{cell(lRa)}</td>
                      <td className="money">{money(vaoTT)}</td>
                      <td className="money">{vaoTK == null ? <span className="muted">chưa nhập</span> : money(vaoTK)}</td>
                      <td className="money">{cell(lVao)}</td>
                      <td><button className="btn-mini" onClick={() => moSua(r.ma_ky)}>{tk ? 'Sửa' : 'Nhập'}</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {edit && (
        <div className="modal-bg" onClick={() => setEdit(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Tờ khai kỳ {edit}</h3>
            <div className="small muted" style={{ marginBottom: 12 }}>Nhập theo số đã kê trên tờ khai 01/GTGT (đơn vị: đồng).</div>
            <div className="grid2">
              <div><label className="lbl">Doanh thu đầu ra (chưa thuế)</label><input className="inp" value={form.ra_cthue} onChange={(e) => setForm({ ...form, ra_cthue: e.target.value })} inputMode="numeric" /></div>
              <div><label className="lbl">Thuế GTGT đầu ra</label><input className="inp" value={form.ra_thue} onChange={(e) => setForm({ ...form, ra_thue: e.target.value })} inputMode="numeric" /></div>
              <div><label className="lbl">Giá trị mua vào (chưa thuế)</label><input className="inp" value={form.vao_cthue} onChange={(e) => setForm({ ...form, vao_cthue: e.target.value })} inputMode="numeric" /></div>
              <div><label className="lbl">Thuế GTGT đầu vào được khấu trừ</label><input className="inp" value={form.vao_thue} onChange={(e) => setForm({ ...form, vao_thue: e.target.value })} inputMode="numeric" /></div>
            </div>
            <div style={{ marginTop: 10 }}><label className="lbl">Ghi chú</label><input className="inp" value={form.ghi_chu} onChange={(e) => setForm({ ...form, ghi_chu: e.target.value })} /></div>
            <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
              <button className="btn-ghost" onClick={() => setEdit(null)}>Hủy</button>
              <button className="btn-ai" onClick={luu} disabled={saving}>{saving ? <Spin /> : 'Lưu'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
