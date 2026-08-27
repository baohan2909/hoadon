import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money, dateTimeVN } from '../lib/fmt'
import { Sel, Chip, Spin, Drawer } from '../lib/ui'
import ChiTietHoaDon from './ChiTietHoaDon.jsx'

const LIMIT = 30
const TEN_LOAI = {
  doi_trang_thai: 'Cổng thuế đổi trạng thái',
  ncc_rui_ro: 'NCC trong danh sách rủi ro',
  sai_mst_mua: 'Sai MST bên mua',
  tt_20tr: '≥20 triệu chưa đủ chứng từ',
  ncc_moi_lon: 'NCC mới · giá trị lớn',
  don_cuoi_thang: 'Xuất dồn cuối tháng',
  ve_muon: 'Hóa đơn về muộn',
}
const MUC = { cao: 'err', trung: 'warn', thap: 'gray' }

export default function RuiRo({ session, onExpire, onDoc }) {
  const [tab, setTab] = useState('cb')

  // ── tab cảnh báo ──
  const [tt, setTt] = useState('moi')
  const [muc, setMuc] = useState('')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [sel, setSel] = useState(null)

  async function tai(p = page) {
    setLoading(true)
    const r = await data.canhbaoList({ trang_thai: tt || undefined, muc_do: muc || undefined, limit: LIMIT, offset: p * LIMIT })
    setLoading(false)
    if (r.ok) { setRows(r.rows || []); setTotal(r.total ?? 0) }
  }
  useEffect(() => { setPage(0); tai(0) }, [tt, muc])

  async function quetNgay() {
    setLoading(true)
    await data.ganKy()
    const r = await data.quet()
    setLoading(false)
    if (r.ok) {
      const k = r.kq || {}
      const tongMoi = Object.values(k).reduce((a, b) => a + (Number(b) || 0), 0)
      alert(tongMoi > 0 ? `Quét xong — ${tongMoi} cảnh báo mới.` : 'Quét xong — không có cảnh báo mới.')
    } else alert('Quét lỗi')
    setPage(0); await tai(0); onDoc && onDoc()
  }
  async function doiTT(ids, trang_thai) {
    await data.canhbaoCapnhat(ids, trang_thai)
    await tai(page); onDoc && onDoc()
  }
  async function moHd(id) {
    const r = await data.one(id)
    if (r.ok && r.hoadon) setSel(r.hoadon)
    else alert('Không đọc được hóa đơn')
  }

  // ── tab NCC rủi ro ──
  const [ds, setDs] = useState([])
  const [dan, setDan] = useState('')
  const [busyN, setBusyN] = useState(false)

  const taiNcc = async () => { const r = await data.nccRuiroList(); if (r.ok) setDs(r.rows || []) }
  useEffect(() => { if (tab === 'ncc') taiNcc() }, [tab])

  function parseDong(lines) {
    const out = []
    for (const raw of lines) {
      const line = String(raw ?? '').trim()
      if (!line) continue
      const parts = line.split(/[\t;,]/).map(s => String(s).trim())
      const mst = (parts[0] || '').replace(/\D/g, '')
      if (mst.length >= 10 && mst.length <= 13) out.push({ mst, ten: parts[1] || null, ly_do: parts[2] || null })
    }
    return out
  }
  async function nhapDan() {
    const rows2 = parseDong(dan.split(/\r?\n/))
    if (!rows2.length) { alert('Không nhận được MST hợp lệ nào (mỗi dòng: MST[Tab]Tên[Tab]Lý do).'); return }
    setBusyN(true)
    const r = await data.nccRuiroNhap(rows2)
    setBusyN(false)
    alert(r.ok ? `Đã nhập ${r.so_nhap} NCC.` : 'Nhập lỗi')
    setDan(''); taiNcc()
  }
  async function nhapFile(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setBusyN(true)
    try {
      const XLSX = await import('xlsx')
      const wb = XLSX.read(await f.arrayBuffer())
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false })
      const rows2 = parseDong(aoa.map(r => [r[0], r[1], r[2]].filter(x => x != null).join('\t')))
      if (!rows2.length) { alert('File không có MST hợp lệ ở cột đầu.'); setBusyN(false); return }
      const r = await data.nccRuiroNhap(rows2)
      alert(r.ok ? `Đã nhập ${r.so_nhap} NCC từ file.` : 'Nhập lỗi')
      taiNcc()
    } catch (err) { alert('Đọc file lỗi: ' + err) }
    setBusyN(false)
  }

  const maxPage = Math.max(0, Math.ceil(total / LIMIT) - 1)

  return (
    <div>
      <div className="cmdbar">
        <h1>Trung tâm rủi ro</h1>
        <div className="sub">Cảnh báo hóa đơn bị hủy/điều chỉnh · NCC rủi ro · sai MST · 20 triệu chưa chứng từ · bất thường</div>
      </div>

      <div className="tabs">
        <div className={'tab' + (tab === 'cb' ? ' on' : '')} onClick={() => setTab('cb')}>Cảnh báo{total > 0 && tab !== 'cb' ? ` (${total})` : ''}</div>
        <div className={'tab' + (tab === 'ncc' ? ' on' : '')} onClick={() => setTab('ncc')}>Danh sách NCC rủi ro</div>
      </div>

      {tab === 'cb' && (
        <>
          <div className="card">
            <div className="grid4">
              <div><label className="lbl">Trạng thái</label>
                <Sel value={tt} onChange={setTt} options={[
                  { v: 'moi', label: 'Mới' }, { v: 'da_xem', label: 'Đã xem' },
                  { v: 'da_xu_ly', label: 'Đã xử lý' }, { v: '', label: 'Tất cả' },
                ]} /></div>
              <div><label className="lbl">Mức độ</label>
                <Sel value={muc} onChange={setMuc} options={[
                  { v: '', label: 'Tất cả' }, { v: 'cao', label: 'Cao' },
                  { v: 'trung', label: 'Trung bình' }, { v: 'thap', label: 'Thấp' },
                ]} /></div>
              <div><label className="lbl">&nbsp;</label>
                <button className="btn-ai" style={{ width: '100%' }} onClick={quetNgay} disabled={loading}>
                  {loading ? <Spin /> : 'Quét ngay'}</button></div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <Chip kind="gray">Tổng: <b style={{ marginLeft: 4 }}>{money(total)}</b> cảnh báo</Chip></div>
            </div>
            <div className="hint" style={{ marginTop: 8 }}>
              "Quét ngay" chạy 5 luật trên toàn kho. Riêng luật <b>đổi trạng thái trên cổng</b> chạy khi có rà soát (tự động theo giờ nếu anh bật cron, hoặc sau mỗi đợt tải đè cùng khoảng ngày).
            </div>
          </div>

          <div className="card" style={{ padding: 0 }}>
            {loading ? <div className="center-pad"><Spin /></div> : rows.length === 0 ? (
              <div className="center-pad">Không có cảnh báo nào.</div>
            ) : rows.map(c => (
              <div key={c.id} className={'cb-item' + (c.trang_thai === 'moi' ? ' moi' : '')}>
                <Chip kind={MUC[c.muc_do] || 'gray'}>{c.muc_do === 'cao' ? 'CAO' : c.muc_do === 'trung' ? 'TRUNG' : 'THẤP'}</Chip>
                <div className="cb-body">
                  <div className="cb-nd">{c.noi_dung}</div>
                  <div className="cb-meta">{TEN_LOAI[c.loai] || c.loai} · {dateTimeVN(c.created_at)}{c.trang_thai !== 'moi' ? ' · ' + (c.trang_thai === 'da_xem' ? 'đã xem' : 'đã xử lý') : ''}</div>
                </div>
                <div className="cb-acts">
                  {c.hoadon_id && <button className="btn-ghost" onClick={() => moHd(c.hoadon_id)}>Mở HĐ</button>}
                  {c.trang_thai === 'moi' && <button className="btn-ghost" onClick={() => doiTT([c.id], 'da_xem')}>Đã xem</button>}
                  {c.trang_thai !== 'da_xu_ly' && <button className="btn-teal" onClick={() => doiTT([c.id], 'da_xu_ly')}>Đã xử lý</button>}
                </div>
              </div>
            ))}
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

      {tab === 'ncc' && (
        <>
          <div className="card">
            <label className="lbl">Dán danh sách (mỗi dòng: MST [Tab hoặc phẩy] Tên [Tab] Lý do — chỉ MST cũng được)</label>
            <textarea className="inp" rows={5} style={{ resize: 'vertical', fontFamily: 'var(--mono)', fontSize: 12 }}
              value={dan} onChange={e => setDan(e.target.value)}
              placeholder={'0301234567\tCÔNG TY A\tCV 1798/TCT\n0309876543\tCÔNG TY B\tBỏ địa chỉ kinh doanh'} />
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <button className="btn-teal" onClick={nhapDan} disabled={busyN}>{busyN ? <Spin /> : 'Nhập từ ô dán'}</button>
              <label className="btn-ghost" style={{ cursor: 'pointer' }}>
                Nhập từ file Excel/CSV
                <input type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={nhapFile} />
              </label>
              <div style={{ flex: 1 }} />
              <Chip kind="gray">Đang theo dõi: <b style={{ marginLeft: 4 }}>{money(ds.length)}</b> NCC</Chip>
            </div>
            <div className="hint" style={{ marginTop: 8 }}>File Excel: cột 1 = MST, cột 2 = Tên, cột 3 = Lý do. Sau khi nhập, bấm <b>Quét ngay</b> ở tab Cảnh báo để đối chiếu toàn kho.</div>
          </div>
          <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="tbl">
              <thead><tr><th>MST</th><th className="left">Tên</th><th className="left">Lý do</th><th></th></tr></thead>
              <tbody>
                {ds.map(n => (
                  <tr key={n.mst}>
                    <td style={{ fontFamily: 'var(--mono)' }}>{n.mst}</td>
                    <td className="left">{n.ten || '—'}</td>
                    <td className="left">{n.ly_do || '—'}</td>
                    <td><button className="btn-ghost" onClick={async () => { await data.nccRuiroXoa(n.mst); taiNcc() }}>Xóa</button></td>
                  </tr>
                ))}
                {ds.length === 0 && <tr><td colSpan={4}><div className="center-pad">Chưa có NCC nào trong danh sách.</div></td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {sel && (
        <Drawer onClose={() => setSel(null)}>
          <ChiTietHoaDon invoice={sel} session={session} onExpire={onExpire} onClose={() => setSel(null)} />
        </Drawer>
      )}
    </div>
  )
}
