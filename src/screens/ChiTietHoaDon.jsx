import { gopSelfContained } from '../lib/hoadon-file'
import React, { useState, useEffect } from 'react'
import { portal, data } from '../lib/api'
import { money, moneyD, dateVN, LOAI } from '../lib/fmt'
import { Chip, Spin } from '../lib/ui'

export default function ChiTietHoaDon({ invoice, session, onExpire, onClose }) {
  const [hd, setHd] = useState(invoice)
  const [hang, setHang] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetching, setFetching] = useState(false)
  const [msg, setMsg] = useState('')
  const [daTuLay, setDaTuLay] = useState(false)

  async function tai() {
    setLoading(true)
    const j = await data.one(invoice.id)
    setLoading(false)
    if (j.ok) {
      setHd(j.hoadon || invoice)
      const hs = j.hang || []
      setHang(hs)
      // Chưa có dòng hàng → tự lấy từ cổng thuế ngay (khỏi chờ bấm), 1 lần/lần mở
      if (hs.length === 0 && !daTuLay && session?.token) {
        setDaTuLay(true)
        layChiTiet(j.hoadon || invoice)
      }
    }
  }
  useEffect(() => { tai() }, [invoice.id])

  const keys = (h = hd) => ({
    id: h.id, nbmst: h.nbmst, khhdon: h.khhdon, khmshdon: h.khmshdon, shdon: h.shdon, nguon: h.nguon,
  })

  async function layChiTiet(h) {
    setFetching(true); setMsg('')
    const r = await portal.detail(session.token, keys(h))
    setFetching(false)
    if (!r.ok && r.status === 401) return onExpire()
    if (r.ok) { setMsg(''); tai() }
    else setMsg('Không lấy được chi tiết' + (r.status ? ` (mã ${r.status})` : '') + '. ' + (r.chi_tiet ? String(r.chi_tiet).slice(0, 160) : r.loi || ''))
  }

  async function taiXML() {
    setMsg('Đang lấy XML…')
    const r = await portal.xml(session.token, keys())
    if (!r.ok && r.status === 401) return onExpire()
    const tenGoc = `${hd.nbmst || 'HD'}_${hd.khmshdon || ''}${hd.khhdon || ''}_${hd.shdon || ''}`
    const taiFile = (data, ext, mime) => {
      const blob = new Blob([data], { type: mime })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `${tenGoc}.${ext}`
      a.click(); URL.revokeObjectURL(a.href)
    }
    if (r.ok && r.xml) { taiFile(r.xml, 'xml', 'application/xml'); setMsg('') }
    else if (r.ok && r.zip_b64) {
      const s = atob(r.zip_b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i)
      const { default: JSZip } = await import('jszip')
      const inner = await JSZip.loadAsync(u)
      const names = Object.keys(inner.files).filter((n) => !inner.files[n].dir)
      const xml = names.find((n) => n.toLowerCase().endsWith('.xml'))
      if (xml) { taiFile(await inner.files[xml].async('uint8array'), 'xml', 'application/xml'); setMsg('') }
      else {
        const sc = await gopSelfContained(u, JSZip)
        if (sc) { taiFile(sc.html, 'html', 'text/html;charset=utf-8'); setMsg('') }
        else { taiFile(u, 'zip', 'application/zip'); setMsg('') }
      }
    }
    else setMsg('Chưa tải được XML gốc' + (r.status ? ` (mã ${r.status})` : '') + '. ' + (r.chi_tiet ? String(r.chi_tiet).slice(0, 140) : r.loi || ''))
  }

  const raw = hd.raw || invoice.raw || {}

  return (
    <div>
      {/* Thanh công cụ (không in) */}
      <div className="no-print" style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--bg)', borderBottom: '1px solid var(--line)', padding: '12px 16px', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <b style={{ color: 'var(--teal-deep)' }}>Chi tiết hóa đơn</b>
        <Chip kind="gray">{LOAI[hd.nguon] || hd.nguon}</Chip>
        <div style={{ flex: 1 }} />
        <button className="btn-mini" onClick={() => window.print()}>🖨 In / Lưu PDF</button>
        <button className="btn-mini" onClick={taiXML}>⬇ Tải hóa đơn</button>
        <button className="btn-ghost" onClick={onClose}>Đóng</button>
      </div>

      {msg && <div style={{ padding: '10px 16px 0' }}><Chip kind="err">{msg}</Chip></div>}

      <div style={{ padding: 16 }}>
        <div id="print-area">
          <div className="hd-paper">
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
            {(hd.nbdchi || raw.nbdchi) && <div className="kv"><b>Địa chỉ bán</b><span>{hd.nbdchi || raw.nbdchi}</span></div>}
            <div className="kv"><b>Người mua</b><span>{hd.nmten || '—'}</span></div>
            <div className="kv"><b>MST/CCCD mua</b><span>{hd.nmmst || hd.nmcccd || '—'}</span></div>

            {loading ? (
              <div className="center-pad"><Spin /></div>
            ) : hang.length === 0 ? (
              <div className="no-print" style={{ marginTop: 14 }}>
                {fetching ? (
                  <div className="muted small"><Spin /> Đang lấy chi tiết từ cổng thuế…</div>
                ) : (
                  <>
                    <div className="muted small" style={{ marginBottom: 8 }}>Hóa đơn này chưa có dòng hàng chi tiết (có thể cổng không trả chi tiết cho loại này).</div>
                    <button className="btn-ai" onClick={() => layChiTiet()} disabled={fetching}>Thử lấy lại từ cổng thuế</button>
                  </>
                )}
              </div>
            ) : (
              <table>
                <thead>
                  <tr><th>STT</th><th style={{ textAlign: 'left' }}>Hàng hóa / dịch vụ</th><th>ĐVT</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th><th>Thuế</th></tr>
                </thead>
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
            )}

            <div className="hd-tong">
              <div>
                <div>Cộng tiền hàng: <b>{moneyD(hd.tgtcthue)}</b></div>
                <div>Tiền thuế GTGT: <b>{moneyD(hd.tgtthue)}</b></div>
                {(hd.nguon === 'mua_vao' || hd.nguon === 'mtt_mua') && hd.da_thanh_toan != null && (
                  <div style={{ marginTop: 6 }}>
                    <div>Đã thanh toán: <b style={{ color: 'var(--green)' }}>{moneyD(hd.da_thanh_toan)}</b></div>
                    <div>Còn lại: <b style={{ color: (hd.tgtttbso - hd.da_thanh_toan) > 1000 ? 'var(--magenta)' : 'var(--green)' }}>{moneyD(Math.max(0, (hd.tgtttbso || 0) - (hd.da_thanh_toan || 0)))}</b></div>
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="small muted">Tổng thanh toán</div>
                <div className="big">{moneyD(hd.tgtttbso)}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
