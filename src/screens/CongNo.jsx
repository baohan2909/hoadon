import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money, dateVN } from '../lib/fmt'
import { Sel, Chip, Spin, Drawer } from '../lib/ui'
import ChiTietHoaDon from './ChiTietHoaDon.jsx'

const LIMIT = 30

// ── đổi 1 ô ngày (Date | 'dd/mm/yyyy' | 'yyyy-mm-dd' | serial Excel) → 'yyyy-mm-dd'
function raNgay(v) {
  if (v == null || v === '') return null
  if (v instanceof Date && !isNaN(v)) {
    return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`
  }
  if (typeof v === 'number') {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000))
    if (!isNaN(d)) return d.toISOString().slice(0, 10)
    return null
  }
  const s = String(v).trim()
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return null
}
const raTien = (v) => {
  if (v == null || v === '') return null
  if (typeof v === 'number') return v
  const n = Number(String(v).replace(/[.,\s]/g, ''))
  return isNaN(n) ? null : n
}

export default function CongNo({ session, onExpire }) {
  const [tab, setTab] = useState('cn')

  // ══ TAB CÔNG NỢ ══
  const [loc, setLoc] = useState('chua_du')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [sel, setSel] = useState(null)

  async function tai(p = page) {
    setLoading(true)
    const r = await data.congnoList({ loc, q: q || undefined, limit: LIMIT, offset: p * LIMIT })
    setLoading(false)
    if (r.ok) { setRows(r.rows || []); setTotal(r.total ?? 0) }
  }
  useEffect(() => { setPage(0); tai(0) }, [loc])

  async function moHd(id) {
    const r = await data.one(id)
    if (r.ok && r.hoadon) setSel(r.hoadon)
  }

  // ══ TAB SAO KÊ ══
  const [skTT, setSkTT] = useState('chua_khop')
  const [skRows, setSkRows] = useState([])
  const [skTotal, setSkTotal] = useState(0)
  const [skPage, setSkPage] = useState(0)
  const [skBusy, setSkBusy] = useState(false)
  // mapping file
  const [fileAoa, setFileAoa] = useState(null)   // toàn bộ dòng
  const [headers, setHeaders] = useState([])
  const [map, setMap] = useState({ ngay: '', tien: '', mota: '', magd: '' })
  // khớp tay
  const [khop, setKhop] = useState(null)          // dòng sao kê đang khớp tay
  const [timQ, setTimQ] = useState('')
  const [timKq, setTimKq] = useState([])
  const [timBusy, setTimBusy] = useState(false)

  async function taiSk(p = skPage) {
    setSkBusy(true)
    const r = await data.saokeList({ trang_thai: skTT || undefined, limit: LIMIT, offset: p * LIMIT })
    setSkBusy(false)
    if (r.ok) { setSkRows(r.rows || []); setSkTotal(r.total ?? 0) }
  }
  useEffect(() => { if (tab === 'sk') { setSkPage(0); taiSk(0) } }, [tab, skTT])

  async function chonFile(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    try {
      const XLSX = await import('xlsx')
      const wb = XLSX.read(await f.arrayBuffer(), { cellDates: true })
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true })
      if (!aoa.length) { alert('File trống.'); return }
      const hd = (aoa[0] || []).map((h, i) => String(h ?? `Cột ${i + 1}`))
      setHeaders(hd); setFileAoa(aoa)
      // đoán cột theo tên
      const tim = (kw) => { const i = hd.findIndex(h => kw.some(k => h.toLowerCase().includes(k))); return i >= 0 ? String(i) : '' }
      setMap({
        ngay: tim(['ngày', 'ngay', 'date']),
        tien: tim(['ghi nợ', 'ghi no', 'nợ', 'chi', 'debit', 'số tiền', 'so tien', 'amount']),
        mota: tim(['diễn giải', 'dien giai', 'mô tả', 'mo ta', 'nội dung', 'noi dung', 'description', 'remark']),
        magd: tim(['mã gd', 'ma gd', 'số bút toán', 'reference', 'ref', 'mã giao dịch']),
      })
    } catch (err) { alert('Đọc file lỗi: ' + err) }
  }
  async function nhapSk() {
    if (!fileAoa) return
    if (map.ngay === '' || map.tien === '') { alert('Chọn tối thiểu cột Ngày và cột Số tiền.'); return }
    const rows2 = []
    for (let i = 1; i < fileAoa.length; i++) {
      const r = fileAoa[i] || []
      const ngay = raNgay(r[Number(map.ngay)])
      const tien = raTien(r[Number(map.tien)])
      if (!ngay || !tien) continue
      rows2.push({
        ngay, so_tien: Math.abs(tien),
        mo_ta: map.mota !== '' ? String(r[Number(map.mota)] ?? '') : null,
        ma_gd: map.magd !== '' ? String(r[Number(map.magd)] ?? '') : null,
      })
    }
    if (!rows2.length) { alert('Không đọc được dòng hợp lệ nào — kiểm tra lại cột đã chọn.'); return }
    setSkBusy(true)
    const r = await data.saokeNhap(rows2)
    setSkBusy(false)
    if (r.ok) alert(`Nhập xong: ${money(r.so_moi)} dòng mới · ${money(r.so_trung)} dòng trùng (bỏ qua).`)
    else alert('Nhập lỗi: ' + (r.loi || ''))
    setFileAoa(null); setHeaders([])
    setSkPage(0); taiSk(0)
  }
  async function khopTuDong() {
    setSkBusy(true)
    const r = await data.khopTuDong()
    setSkBusy(false)
    alert(r.ok ? `Đã tự khớp ${money(r.kq?.khop ?? 0)} dòng (diễn giải chứa MST + số tiền khớp).` : 'Khớp lỗi')
    taiSk(0); if (tab === 'cn') tai(0)
  }
  async function timHd() {
    setTimBusy(true)
    const r = await data.list({ q: timQ, nguon: '', limit: 10, offset: 0, sort_k: 'tdlap', sort_d: -1 })
    setTimBusy(false)
    setTimKq(r.ok ? (r.rows || []).filter(x => x.nguon === 'mua_vao' || x.nguon === 'mtt_mua') : [])
  }
  async function xacNhanKhop(hd) {
    const r = await data.khopTay(khop.id, hd.id)
    if (r.ok) { setKhop(null); setTimQ(''); setTimKq([]); taiSk(skPage) }
    else alert('Khớp lỗi: ' + (r.loi || ''))
  }

  const maxPage = Math.max(0, Math.ceil(total / LIMIT) - 1)
  const skMax = Math.max(0, Math.ceil(skTotal / LIMIT) - 1)

  return (
    <div>
      <div className="cmdbar">
        <h1>Công nợ &amp; Sao kê</h1>
        <div className="sub">Theo dõi thanh toán từng hóa đơn mua vào · nhập sao kê ngân hàng · khớp tự động + khớp tay</div>
      </div>

      <div className="tabs">
        <div className={'tab' + (tab === 'cn' ? ' on' : '')} onClick={() => setTab('cn')}>Công nợ hóa đơn</div>
        <div className={'tab' + (tab === 'sk' ? ' on' : '')} onClick={() => setTab('sk')}>Sao kê ngân hàng</div>
      </div>

      {tab === 'cn' && (
        <>
          <div className="card">
            <div className="grid4">
              <div><label className="lbl">Lọc</label>
                <Sel value={loc} onChange={setLoc} options={[
                  { v: 'chua_du', label: 'Chưa thanh toán đủ' },
                  { v: 'tren20', label: '≥20 triệu chưa đủ chứng từ' },
                  { v: '', label: 'Tất cả hóa đơn mua' },
                ]} /></div>
              <div><label className="lbl">Tìm (tên/MST/số HĐ)</label>
                <input className="inp" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && (setPage(0), tai(0))} /></div>
              <div><label className="lbl">&nbsp;</label>
                <button className="btn-ai" style={{ width: '100%' }} onClick={() => { setPage(0); tai(0) }} disabled={loading}>{loading ? <Spin /> : 'Xem'}</button></div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <Chip kind="gray">Khớp lọc: <b style={{ marginLeft: 4 }}>{money(total)}</b> hóa đơn</Chip></div>
            </div>
            <div className="hint" style={{ marginTop: 8 }}>
              Hóa đơn ≥20 triệu bắt buộc có chứng từ thanh toán không dùng tiền mặt mới được khấu trừ — mục lọc thứ hai là danh sách cần soát trước khi quyết toán.
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            {loading ? <div className="center-pad"><Spin /></div> : rows.length === 0 ? (
              <div className="center-pad">Không có hóa đơn khớp lọc.</div>
            ) : (
              <table className="tbl">
                <thead><tr>
                  <th className="left">Người bán</th><th>MST</th><th>Số HĐ</th><th>Ngày</th>
                  <th>Tổng thanh toán</th><th>Đã thanh toán</th><th>Còn lại</th><th>Trạng thái</th>
                </tr></thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.id} className="click" style={{ cursor: 'pointer' }} onClick={() => moHd(r.id)}>
                      <td className="left" style={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.nbten || '—'}</td>
                      <td style={{ fontFamily: 'var(--mono)' }}>{r.nbmst}</td>
                      <td style={{ fontFamily: 'var(--mono)' }}>{r.shdon}</td>
                      <td>{dateVN(r.tdlap)}</td>
                      <td className="money">{money(r.tgtttbso)}</td>
                      <td className="money">{money(r.da_thanh_toan)}</td>
                      <td className="money" style={{ fontWeight: 700, color: r.con_lai > 0 ? 'var(--magenta)' : 'var(--green)' }}>{money(r.con_lai)}</td>
                      <td>{r.trang_thai_tt === 'du' ? <Chip kind="ok">Đủ</Chip> : r.trang_thai_tt === 'mot_phan' ? <Chip kind="warn">Một phần</Chip> : <Chip kind="err">Chưa TT</Chip>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {total > LIMIT && (
            <div className="pager">
              <button className="btn-ghost" disabled={page === 0} onClick={() => { setPage(page - 1); tai(page - 1) }}>← Trước</button>
              <span>Trang {page + 1}/{maxPage + 1}</span>
              <button className="btn-ghost" disabled={page >= maxPage} onClick={() => { setPage(page + 1); tai(page + 1) }}>Sau →</button>
            </div>
          )}
        </>
      )}

      {tab === 'sk' && (
        <>
          <div className="card">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <label className="btn-teal" style={{ cursor: 'pointer' }}>
                Chọn file sao kê (Excel/CSV)
                <input type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={chonFile} />
              </label>
              <button className="btn-ai" onClick={khopTuDong} disabled={skBusy}>{skBusy ? <Spin /> : 'Khớp tự động'}</button>
              <div style={{ flex: 1 }} />
              <Sel value={skTT} onChange={setSkTT} style={{ minWidth: 170 }} options={[
                { v: 'chua_khop', label: 'Chưa khớp' }, { v: 'da_khop', label: 'Đã khớp' },
                { v: 'bo_qua', label: 'Bỏ qua' }, { v: '', label: 'Tất cả' },
              ]} />
            </div>
            <div className="hint" style={{ marginTop: 8 }}>
              Khớp tự động chỉ nhận khi <b>diễn giải chứa MST người bán</b> và <b>số tiền khớp</b> (lệch &lt;1.000đ) với đúng 1 hóa đơn — còn lại để anh khớp tay cho chắc.
            </div>

            {fileAoa && (
              <div style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                <div className="lbl" style={{ marginBottom: 8 }}>Ghép cột file ({money(fileAoa.length - 1)} dòng, hàng đầu là tiêu đề)</div>
                <div className="grid4">
                  <div><label className="lbl">Cột Ngày *</label>
                    <Sel value={map.ngay} onChange={v => setMap(m => ({ ...m, ngay: v }))} placeholder="Chọn cột…"
                      options={headers.map((h, i) => ({ v: String(i), label: h }))} /></div>
                  <div><label className="lbl">Cột Số tiền chi *</label>
                    <Sel value={map.tien} onChange={v => setMap(m => ({ ...m, tien: v }))} placeholder="Chọn cột…"
                      options={headers.map((h, i) => ({ v: String(i), label: h }))} /></div>
                  <div><label className="lbl">Cột Diễn giải</label>
                    <Sel value={map.mota} onChange={v => setMap(m => ({ ...m, mota: v }))} placeholder="(không có)"
                      options={[{ v: '', label: '(không có)' }, ...headers.map((h, i) => ({ v: String(i), label: h }))]} /></div>
                  <div><label className="lbl">Cột Mã GD</label>
                    <Sel value={map.magd} onChange={v => setMap(m => ({ ...m, magd: v }))} placeholder="(không có)"
                      options={[{ v: '', label: '(không có)' }, ...headers.map((h, i) => ({ v: String(i), label: h }))]} /></div>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <button className="btn-gold" onClick={nhapSk} disabled={skBusy}>{skBusy ? <Spin /> : 'Nhập vào hệ thống'}</button>
                  <button className="btn-ghost" onClick={() => { setFileAoa(null); setHeaders([]) }}>Hủy</button>
                </div>
                <div className="hint" style={{ marginTop: 8 }}>Dòng trùng (cùng ngày + số tiền + diễn giải + mã GD) sẽ tự bỏ qua — nhập lại cùng file không sợ đúp.</div>
              </div>
            )}
          </div>

          <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            {skBusy && !fileAoa ? <div className="center-pad"><Spin /></div> : skRows.length === 0 ? (
              <div className="center-pad">Chưa có dòng sao kê nào ({skTT || 'tất cả'}).</div>
            ) : (
              <table className="tbl">
                <thead><tr>
                  <th>Ngày</th><th>Số tiền</th><th className="left">Diễn giải</th><th>Mã GD</th><th>Trạng thái</th><th></th>
                </tr></thead>
                <tbody>
                  {skRows.map(s => (
                    <tr key={s.id}>
                      <td>{dateVN(s.ngay)}</td>
                      <td className="money">{money(s.so_tien)}</td>
                      <td className="left" style={{ maxWidth: 380, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.mo_ta || ''}>{s.mo_ta || '—'}</td>
                      <td style={{ fontFamily: 'var(--mono)' }}>{s.ma_gd || '—'}</td>
                      <td>{s.trang_thai === 'da_khop' ? <Chip kind="ok">Đã khớp</Chip> : s.trang_thai === 'bo_qua' ? <Chip kind="gray">Bỏ qua</Chip> : <Chip kind="warn">Chưa khớp</Chip>}</td>
                      <td>
                        {s.trang_thai === 'chua_khop' && (
                          <span style={{ display: 'inline-flex', gap: 6 }}>
                            <button className="btn-teal" onClick={() => { setKhop(s); setTimQ(''); setTimKq([]) }}>Khớp tay</button>
                            <button className="btn-ghost" onClick={async () => { await data.saokeBoqua(s.id); taiSk(skPage) }}>Bỏ qua</button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {skTotal > LIMIT && (
            <div className="pager">
              <button className="btn-ghost" disabled={skPage === 0} onClick={() => { setSkPage(skPage - 1); taiSk(skPage - 1) }}>← Trước</button>
              <span>Trang {skPage + 1}/{skMax + 1}</span>
              <button className="btn-ghost" disabled={skPage >= skMax} onClick={() => { setSkPage(skPage + 1); taiSk(skPage + 1) }}>Sau →</button>
            </div>
          )}
        </>
      )}

      {khop && (
        <div className="mod-bg" onClick={() => setKhop(null)}>
          <div className="mod" onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 4px' }}>Khớp tay dòng sao kê</h3>
            <div className="hint">{dateVN(khop.ngay)} · <b>{money(khop.so_tien)}đ</b> · {khop.mo_ta || 'không diễn giải'}</div>
            <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
              <input className="inp" style={{ flex: 1 }} placeholder="Tìm hóa đơn: tên NCC, MST, số HĐ…"
                value={timQ} onChange={e => setTimQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && timHd()} autoFocus />
              <button className="btn-ai" onClick={timHd} disabled={timBusy}>{timBusy ? <Spin /> : 'Tìm'}</button>
            </div>
            {timKq.map(h => (
              <div key={h.id} className="cb-item" style={{ cursor: 'pointer' }} onClick={() => xacNhanKhop(h)}>
                <div className="cb-body">
                  <div className="cb-nd"><b>{h.shdon}</b> · {h.nbten || h.nbmst}</div>
                  <div className="cb-meta">{dateVN(h.tdlap)} · tổng {money(h.tgtttbso)}đ · đã TT {money(h.da_thanh_toan || 0)}đ</div>
                </div>
                <button className="btn-teal">Chọn</button>
              </div>
            ))}
            {timKq.length === 0 && <div className="hint">Gõ từ khóa rồi bấm Tìm — chỉ hiện hóa đơn mua vào.</div>}
            <div style={{ textAlign: 'right', marginTop: 12 }}>
              <button className="btn-ghost" onClick={() => setKhop(null)}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {sel && (
        <Drawer onClose={() => setSel(null)}>
          <ChiTietHoaDon invoice={sel} session={session} onExpire={onExpire} onClose={() => setSel(null)} />
        </Drawer>
      )}
    </div>
  )
}
