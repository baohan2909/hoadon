import React, { useState, useEffect } from 'react'
import { portal, data } from '../lib/api'
import { money, dateVN, LOAI, TTHAI, TTXLY, nhanTtxly } from '../lib/fmt'
import { Sel, DateBox, Chip, Spin, Drawer } from '../lib/ui'
import ChiTietHoaDon from './ChiTietHoaDon.jsx'
import { gopSelfContained } from '../lib/hoadon-file'

const NGUON_OPTS = [
  { v: '', label: 'Tất cả nguồn' },
  { v: 'mua_vao', label: 'Mua vào' },
  { v: 'ban_ra', label: 'Bán ra' },
  { v: 'mtt_mua', label: 'MTT · mua' },
  { v: 'mtt_ban', label: 'MTT · bán' },
]
const TTHAI_OPTS = [{ v: '', label: 'Trạng thái HĐ: tất cả' },
  ...Object.entries(TTHAI).map(([v, label]) => ({ v, label }))]
const TTXLY_OPTS = [{ v: '', label: 'Kết quả KT: tất cả' },
  ...Object.entries(TTXLY).map(([v, label]) => ({ v, label }))]

const LIMIT = 30
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const emptyF = { q: '', nguon: '', ttxly: '', tthai: '', nbmst: '', nmmst: '', khhdon: '', shdon: '', tu: '', den: '' }

// Chip trạng thái gộp: ưu tiên trạng thái hóa đơn bất thường, sau đó kết quả kiểm tra
function ChipTrangThai({ r }) {
  if (r.tthai >= 2) {
    const kind = r.tthai === 6 ? 'err' : (r.tthai >= 4 ? 'warn' : '')
    return <Chip kind={kind}>{TTHAI[r.tthai] || `Mã ${r.tthai}`}</Chip>
  }
  if (r.ttxly == null) return ''
  const kind = r.ttxly === 3 ? 'err' : ([5, 6, 7, 8].includes(r.ttxly) ? 'ok' : 'gray')
  return <Chip kind={kind}>{nhanTtxly(r.ttxly)}</Chip>
}

// Bản thể hiện rút gọn dùng cho in hàng loạt
function BanIn({ hd, hang }) {
  return (
    <div className="hd-paper" style={{ pageBreakAfter: 'always', marginBottom: 24 }}>
      <div className="h-top">
        <div>
          <h3>HÓA ĐƠN GIÁ TRỊ GIA TĂNG</h3>
          <div className="small muted" style={{ marginTop: 4 }}>Ký hiệu {hd.khmshdon}{hd.khhdon} · Số {hd.shdon}</div>
        </div>
        <div style={{ textAlign: 'right' }} className="small">
          <div>Ngày lập: <b>{dateVN(hd.tdlap)}</b></div>
          <div className="muted">Mã tra cứu (id): {hd.hdon_id || '—'}</div>
        </div>
      </div>
      <div className="kv"><b>Người bán</b><span>{hd.nbten || '—'}</span></div>
      <div className="kv"><b>MST bán</b><span>{hd.nbmst || '—'}</span></div>
      <div className="kv"><b>Người mua</b><span>{hd.nmten || '—'}</span></div>
      <div className="kv"><b>MST/CCCD mua</b><span>{hd.nmmst || hd.nmcccd || '—'}</span></div>
      {hang.length > 0 ? (
        <table>
          <thead><tr><th>STT</th><th style={{ textAlign: 'left' }}>Hàng hóa / dịch vụ</th><th>ĐVT</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th><th>Thuế</th></tr></thead>
          <tbody>
            {hang.map((h, i) => (
              <tr key={i}>
                <td style={{ textAlign: 'center' }}>{h.stt ?? i + 1}</td>
                <td>{h.ten}</td>
                <td style={{ textAlign: 'center' }}>{h.dvtinh || ''}</td>
                <td className="r">{money(h.sluong)}</td>
                <td className="r">{money(h.dgia)}</td>
                <td className="r">{money(h.thtien)}</td>
                <td style={{ textAlign: 'center' }}>{h.tsuat || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <div className="small muted" style={{ margin: '12px 0' }}>(Không lấy được dòng hàng chi tiết cho tờ này)</div>}
      <div className="hd-tong">
        <div>
          <div>Cộng tiền hàng: <b>{money(hd.tgtcthue)}đ</b></div>
          <div>Tiền thuế GTGT: <b>{money(hd.tgtthue)}đ</b></div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="small muted">Tổng thanh toán</div>
          <div className="big">{money(hd.tgtttbso)}đ</div>
        </div>
      </div>
    </div>
  )
}

export default function KhoHoaDon({ session, onExpire }) {
  const [f, setF] = useState(emptyF)
  const [sort, setSort] = useState({ k: 'tdlap', d: -1 })
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [sel, setSel] = useState(null)
  const [tick, setTick] = useState({})       // id → row (giữ qua nhiều trang)
  const [loMsg, setLoMsg] = useState('')     // tiến độ tác vụ hàng loạt
  const [inLo, setInLo] = useState(null)     // [{hd, hang}] khi in hàng loạt

  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v }))
  const setInp = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }))

  async function tai(p = page, s = sort) {
    setLoading(true)
    const j = await data.list({ ...f, sort_k: s.k, sort_d: s.d, limit: LIMIT, offset: p * LIMIT })
    setLoading(false)
    if (j.ok) { setRows(j.rows || []); setTotal(j.total ?? 0) }
    else { setRows([]); setTotal(0) }
  }
  useEffect(() => { tai(0, sort) }, [])

  function timKiem() { setPage(0); tai(0, sort) }
  function xoaLoc() { setF(emptyF); setPage(0); setTimeout(() => tai(0, sort), 0) }
  function doiSort(k) { const s = { k, d: sort.k === k ? -sort.d : -1 }; setSort(s); tai(page, s) }
  function doiTrang(p) { setPage(p); tai(p, sort) }

  const Th = ({ k, children, cls = '' }) => (
    <th className={'sortable ' + cls} onClick={() => doiSort(k)}>
      {children}{sort.k === k ? (sort.d === -1 ? ' ▼' : ' ▲') : ''}
    </th>
  )
  const maxPage = Math.max(0, Math.ceil(total / LIMIT) - 1)

  // ── chọn nhiều ──
  const soChon = Object.keys(tick).length
  const toggle = (r) => setTick((o) => { const n = { ...o }; if (n[r.id]) delete n[r.id]; else n[r.id] = r; return n })
  const chonTrang = () => setTick((o) => { const n = { ...o }; const du = rows.every(r => n[r.id]); for (const r of rows) { if (du) delete n[r.id]; else n[r.id] = r } return n })
  async function chonTatCaLoc() {
    setLoMsg('Đang chọn tất cả theo bộ lọc…')
    const n = {}
    let off = 0
    for (;;) {
      const j = await data.list({ ...f, sort_k: sort.k, sort_d: sort.d, limit: 500, offset: off })
      if (!j.ok) break
      for (const r of (j.rows || [])) n[r.id] = r
      if ((j.rows || []).length < 500) break
      off += 500
      if (Object.keys(n).length >= 20000) break
    }
    setTick(n); setLoMsg('')
  }

  // ── Xuất Excel toàn bộ theo bộ lọc ──
  async function xuatExcel() {
    setLoMsg('Đang gom dữ liệu…')
    const all = []
    let off = 0
    for (;;) {
      const j = await data.list({ ...f, sort_k: sort.k, sort_d: sort.d, limit: 200, offset: off })
      if (!j.ok) { alert('Đọc lỗi'); setLoMsg(''); return }
      all.push(...(j.rows || []))
      setLoMsg(`Đang gom ${money(all.length)}/${money(j.total ?? all.length)}…`)
      if ((j.rows || []).length < 200) break
      off += 200
      if (all.length >= 50000) break
    }
    const XLSX = await import('xlsx')
    const aoa = [
      ['DANH SÁCH HÓA ĐƠN — NS INVOICE'],
      [`Xuất lúc: ${new Date().toLocaleString('vi-VN')} · ${money(all.length)} tờ`],
      [],
      ['STT', 'Nguồn', 'Ký hiệu', 'Số HĐ', 'Ngày lập', 'Tên người bán', 'MST bán', 'MST/CCCD mua', 'Chưa thuế', 'VAT', 'Tổng TT', 'Trạng thái HĐ', 'Kết quả kiểm tra', 'Kỳ'],
      ...all.map((r, i) => [
        i + 1, LOAI[r.nguon] || r.nguon, `${r.khmshdon ?? ''}${r.khhdon ?? ''}`, r.shdon ?? '', dateVN(r.tdlap),
        r.nbten ?? '', r.nbmst ?? '', r.nmmst || r.nmcccd || '',
        Number(r.tgtcthue || 0), Number(r.tgtthue || 0), Number(r.tgtttbso || 0),
        TTHAI[r.tthai] || (r.tthai ?? ''), nhanTtxly(r.ttxly), (r.ky || '') + (r.ve_muon ? ' · muộn' : ''),
      ]),
    ]
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    ws['!cols'] = [{ wch: 6 }, { wch: 11 }, { wch: 10 }, { wch: 10 }, { wch: 11 }, { wch: 42 }, { wch: 14 }, { wch: 14 }, { wch: 15 }, { wch: 13 }, { wch: 15 }, { wch: 16 }, { wch: 22 }, { wch: 12 }]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'HoaDon')
    XLSX.writeFile(wb, `kho-hoa-don-${new Date().toISOString().slice(0, 10)}.xlsx`)
    setLoMsg('')
  }

  // ── Tải XML hàng loạt (zip) ──
  async function taiXmlLo() {
    const ds = Object.values(tick)
    if (!ds.length) return
    if (ds.length > 200) { alert('Tối đa 200 tờ mỗi lô XML — bỏ bớt rồi tải tiếp lô sau.'); return }
    const { default: JSZip } = await import('jszip')
    const zip = new JSZip()
    const b64toU8 = (b64) => { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u }
    let ok = 0, loi = 0
    for (let i = 0; i < ds.length; i++) {
      const r = ds[i]
      setLoMsg(`Đang tải XML ${i + 1}/${ds.length}…`)
      const kq = await portal.xml(session.token, { id: r.id, nbmst: r.nbmst, khhdon: r.khhdon, khmshdon: r.khmshdon, shdon: r.shdon, nguon: r.nguon })
      if (kq.status === 401) { onExpire(); return }
      const ten = `${r.nbmst || 'HD'}_${r.khmshdon ?? ''}${r.khhdon ?? ''}_${r.shdon}`
      if (kq.ok && kq.xml) {
        zip.file(`${ten}.xml`, kq.xml); ok++
      } else if (kq.ok && kq.zip_b64) {
        try {
          const u8 = b64toU8(kq.zip_b64)
          const inner = await JSZip.loadAsync(u8)
          const names = Object.keys(inner.files).filter((n) => !inner.files[n].dir)
          const xmls = names.filter((n) => n.toLowerCase().endsWith('.xml'))
          if (xmls.length) {
            // Có XML gốc → lấy .xml (chuẩn lưu trữ)
            let k = 0
            for (const n of xmls) { const c = await inner.files[n].async('uint8array'); zip.file(xmls.length > 1 ? `${ten}_${++k}.xml` : `${ten}.xml`, c) }
          } else {
            // Bản thể hiện → gộp thành 1 file HTML tự chứa (mở là đủ nền)
            const sc = await gopSelfContained(u8, JSZip)
            if (sc) zip.file(`${ten}.html`, sc.html)
            else { for (const n of names) { const c = await inner.files[n].async('uint8array'); zip.file(`${ten}/${n.split('/').pop()}`, c) } }
          }
          ok++
        } catch { zip.file(`${ten}.zip`, b64toU8(kq.zip_b64)); ok++ }
      } else loi++
      await sleep(500)
    }
    if (ok === 0) { setLoMsg(''); alert('Không tải được XML tờ nào — có thể cổng chưa mở kênh XML cho tài khoản này. Anh vào cổng thật bấm tải XML 1 tờ, bắt Network chữ "export" gửi em để khớp đường dẫn.'); return }
    setLoMsg('Đang nén…')
    const blob = await zip.generateAsync({ type: 'blob' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `xml-hoa-don-${new Date().toISOString().slice(0, 10)}.zip`
    a.click(); URL.revokeObjectURL(a.href)
    setLoMsg('')
    alert(`Đã đóng gói ${ok} XML${loi ? ` · ${loi} tờ lỗi (giữ chọn để thử lại)` : ''}.`)
    if (!loi) setTick({})
  }

  // ── Xóa hàng loạt (theo tick đã chọn — kết hợp bộ lọc ngày + Chọn tất cả theo bộ lọc ở trên) ──
  async function xoaLo() {
    const ids = Object.keys(tick).map(Number)
    if (!ids.length) return
    if (!confirm(`Xóa vĩnh viễn ${ids.length} hóa đơn đã chọn? Không thể hoàn tác.`)) return
    setLoMsg('Đang xóa…')
    const r = await data.xoaHoaDon(ids)
    setLoMsg('')
    if (!r?.ok) { alert(r?.loi || 'Xóa lỗi'); return }
    let msg = `Đã xóa ${r.da_xoa} tờ.`
    if (r.bi_chan > 0) msg += ` ${r.bi_chan} tờ KHÔNG xóa được vì đang nằm trong 1 bàn kế toán (${r.mau_bi_chan || ''}${r.bi_chan > 5 ? '…' : ''}) — mở lại/xóa bàn đó trước nếu vẫn muốn xóa.`
    alert(msg)
    setTick({}); tai(page, sort)
  }

  // ── In PDF hàng loạt (1 file nhiều trang) ──
  async function inPdfLo() {
    const ds = Object.values(tick)
    if (!ds.length) return
    if (ds.length > 100) { alert('Tối đa 100 tờ mỗi lần in — bỏ bớt rồi in lô sau.'); return }
    const goi = []
    for (let i = 0; i < ds.length; i++) {
      const r = ds[i]
      setLoMsg(`Đang chuẩn bị ${i + 1}/${ds.length}…`)
      let j = await data.one(r.id)
      if (j.ok && (j.hang || []).length === 0) {
        const d = await portal.detail(session.token, { id: r.id, nbmst: r.nbmst, khhdon: r.khhdon, khmshdon: r.khmshdon, shdon: r.shdon, nguon: r.nguon })
        if (d.status === 401) { onExpire(); return }
        if (d.ok) j = await data.one(r.id)
        await sleep(400)
      }
      goi.push({ hd: (j.ok && j.hoadon) || r, hang: (j.ok && j.hang) || [] })
    }
    setLoMsg('')
    setInLo(goi)
    setTimeout(() => { window.print(); setInLo(null) }, 400)
  }

  return (
    <div>
      <div className="cmdbar">
        <h1>Kho hóa đơn</h1>
        <div className="sub">Tra cứu · lọc theo trạng thái · xuất Excel · tải hóa đơn gốc · in PDF hàng loạt</div>
      </div>

      <div className="card">
        <div className="grid4">
          <div><label className="lbl">Tìm nhanh (tên/số HĐ)</label><input className="inp" value={f.q} onChange={setInp('q')} onKeyDown={(e) => e.key === 'Enter' && timKiem()} placeholder="tên NCC, số HĐ…" /></div>
          <div><label className="lbl">Nguồn</label><Sel value={f.nguon} onChange={set('nguon')} options={NGUON_OPTS} /></div>
          <div><label className="lbl">Trạng thái hóa đơn</label><Sel value={f.tthai} onChange={set('tthai')} options={TTHAI_OPTS} /></div>
          <div><label className="lbl">Kết quả kiểm tra</label><Sel value={f.ttxly} onChange={set('ttxly')} options={TTXLY_OPTS} /></div>
          <div><label className="lbl">MST người bán</label><input className="inp" value={f.nbmst} onChange={setInp('nbmst')} /></div>
          <div><label className="lbl">MST / CCCD người mua</label><input className="inp" value={f.nmmst} onChange={setInp('nmmst')} /></div>
          <div><label className="lbl">Ký hiệu HĐ</label><input className="inp" value={f.khhdon} onChange={setInp('khhdon')} placeholder="C22TYY" /></div>
          <div><label className="lbl">Số hóa đơn</label><input className="inp" value={f.shdon} onChange={setInp('shdon')} /></div>
        </div>
        <div className="grid4" style={{ marginTop: 12 }}>
          <div><label className="lbl">Ngày lập từ</label><DateBox value={f.tu} onChange={set('tu')} /></div>
          <div><label className="lbl">đến</label><DateBox value={f.den} onChange={set('den')} /></div>
          <div><label className="lbl">&nbsp;</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-ai" style={{ flex: 1 }} onClick={timKiem}>{loading ? <Spin /> : 'Tìm'}</button>
              <button className="btn-ghost" onClick={xoaLoc}>Xóa lọc</button>
            </div>
          </div>
          <div><label className="lbl">&nbsp;</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-gold" style={{ flex: 1 }} onClick={xuatExcel} disabled={!!loMsg}>Excel ({money(total)})</button>
              <button className="btn-ghost" onClick={chonTatCaLoc} disabled={!!loMsg || total === 0}>Chọn tất cả</button>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          <Chip kind="gray">Tổng khớp: <b style={{ marginLeft: 4 }}>{money(total)}</b> hóa đơn</Chip>
          {loMsg && <Chip>{loMsg}</Chip>}
        </div>
      </div>

      {soChon > 0 && (
        <div className="card selbar">
          <Chip>Đã chọn <b style={{ margin: '0 4px' }}>{money(soChon)}</b> tờ</Chip>
          <button className="btn-teal" onClick={taiXmlLo} disabled={!!loMsg}>Tải hóa đơn (.zip)</button>
          <button className="btn-primary" onClick={inPdfLo} disabled={!!loMsg}>In PDF hàng loạt</button>
          <button className="btn-ghost" style={{ color: 'var(--red)', borderColor: 'var(--red)' }} onClick={xoaLo} disabled={!!loMsg}>Xóa đã chọn</button>
          <div style={{ flex: 1 }} />
          <button className="btn-ghost" onClick={() => setTick({})}>Bỏ chọn tất cả</button>
        </div>
      )}

      <div className="card">
        {loading ? <div className="center-pad"><Spin /></div> : rows.length === 0 ? (
          <div className="center-pad">Không có hóa đơn khớp bộ lọc.</div>
        ) : (
          <>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th><input type="checkbox" checked={rows.length > 0 && rows.every(r => tick[r.id])} onChange={chonTrang} /></th>
                    <th className="col-idx">#</th>
                    <th>Nguồn</th>
                    <Th k="nbmst">MST bán</Th>
                    <th className="left">Tên người bán</th>
                    <th>MST/CCCD mua</th>
                    <th>Ký hiệu</th>
                    <Th k="shdon">Số HĐ</Th>
                    <Th k="tdlap">Ngày lập</Th>
                    <Th k="tgtcthue" cls="money">Chưa thuế</Th>
                    <Th k="tgtthue" cls="money">VAT</Th>
                    <Th k="tgtttbso" cls="money">Tổng TT</Th>
                    <th>Trạng thái</th>
                    <th>Kỳ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id} onClick={() => setSel(r)} style={{ cursor: 'pointer' }}>
                      <td onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={!!tick[r.id]} onChange={() => toggle(r)} />
                      </td>
                      <td className="col-idx">{page * LIMIT + i + 1}</td>
                      <td><Chip kind="gray">{LOAI[r.nguon] || r.nguon}</Chip></td>
                      <td>{r.nbmst}</td>
                      <td className="left">{r.nbten}</td>
                      <td>{r.nmmst || r.nmcccd || ''}</td>
                      <td>{r.khhdon}</td>
                      <td>{r.shdon}</td>
                      <td>{dateVN(r.tdlap)}</td>
                      <td className="money">{money(r.tgtcthue)}</td>
                      <td className="money">{money(r.tgtthue)}</td>
                      <td className="money">{money(r.tgtttbso)}</td>
                      <td className="left"><ChipTrangThai r={r} /></td>
                      <td>{r.ky ? (r.ve_muon ? <Chip kind="warn">{r.ky} · muộn</Chip> : <span style={{ fontFamily: 'var(--mono)' }}>{r.ky}</span>) : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pager">
              <button className="btn-mini" disabled={page <= 0} onClick={() => doiTrang(page - 1)}>← Trước</button>
              <span className="small muted">Trang {page + 1} / {maxPage + 1}</span>
              <button className="btn-mini" disabled={page >= maxPage} onClick={() => doiTrang(page + 1)}>Sau →</button>
            </div>
          </>
        )}
      </div>

      {sel && (
        <Drawer onClose={() => setSel(null)}>
          <ChiTietHoaDon invoice={sel} session={session} onExpire={onExpire} onClose={() => setSel(null)} />
        </Drawer>
      )}

      {inLo && (
        <div id="print-area" className="print-lo">
          {inLo.map((x, i) => <BanIn key={i} hd={x.hd} hang={x.hang} />)}
        </div>
      )}
    </div>
  )
}
