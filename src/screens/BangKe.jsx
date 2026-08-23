import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money, dateVN } from '../lib/fmt'
import { Sel, Chip, Spin } from '../lib/ui'

const LIMIT = 5000

export default function BangKe() {
  const [dsKy, setDsKy] = useState([])
  const [maKy, setMaKy] = useState('')
  const [nguon, setNguon] = useState('mua')
  const [rows, setRows] = useState([])
  const [tongHd, setTongHd] = useState(0)
  const [loading, setLoading] = useState(false)
  const [tienDo, setTienDo] = useState('')
  const [daXem, setDaXem] = useState(false)

  useEffect(() => {
    data.kyList().then(r => {
      if (r.ok) {
        const ks = r.rows || []
        setDsKy(ks)
        if (ks.length && !maKy) setMaKy(ks[0].ma_ky)
      }
    })
  }, [])

  async function xem() {
    if (!maKy) { alert('Chưa có kỳ — vào màn "Kỳ kê khai" tạo kỳ trước.'); return }
    setLoading(true); setDaXem(false); setRows([]); setTienDo('')
    const all = []
    let offset = 0, tong = 0
    for (;;) {
      const r = await data.bangKe({ ma_ky: maKy, nguon, limit: LIMIT, offset })
      if (!r.ok) { alert('Đọc bảng kê lỗi: ' + (r.loi || '')); break }
      all.push(...(r.rows || []))
      tong = r.total_hd ?? tong
      setTienDo(`Đã đọc ${money(Math.min(offset + (r.so_hd || 0), tong))}/${money(tong)} hóa đơn…`)
      if ((r.so_hd || 0) < LIMIT) break
      offset += LIMIT
    }
    setRows(all); setTongHd(tong); setTienDo(''); setLoading(false); setDaXem(true)
  }

  const tong = rows.reduce((a, r) => ({ cthue: a.cthue + Number(r.cthue || 0), thue: a.thue + Number(r.thue || 0) }), { cthue: 0, thue: 0 })
  const laMua = nguon !== 'ban'

  async function xuatExcel() {
    if (!rows.length) return
    const XLSX = await import('xlsx')
    const tieuDe = laMua
      ? 'BẢNG KÊ HÓA ĐƠN, CHỨNG TỪ HÀNG HÓA, DỊCH VỤ MUA VÀO'
      : 'BẢNG KÊ HÓA ĐƠN, CHỨNG TỪ HÀNG HÓA, DỊCH VỤ BÁN RA'
    const doiTac = laMua ? 'người bán' : 'người mua'
    const aoa = [
      [tieuDe],
      [`Kỳ: ${maKy}`],
      [],
      ['STT', 'Số hóa đơn', 'Ký hiệu', 'Ngày lập', `Tên ${doiTac}`, `MST ${doiTac}`, 'Giá trị chưa thuế', 'Thuế suất', 'Tiền thuế', 'Ghi chú'],
      ...rows.map((r, i) => [
        i + 1, r.shdon ?? '', r.khhdon ?? '', dateVN(r.tdlap), r.ten ?? '', r.mst ?? '',
        Number(r.cthue || 0), r.tsuat ?? '', Number(r.thue || 0), r.ve_muon ? 'về muộn' : '',
      ]),
      ['', '', '', '', '', 'TỔNG CỘNG', tong.cthue, '', tong.thue, ''],
    ]
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    ws['!cols'] = [{ wch: 6 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 44 }, { wch: 16 }, { wch: 18 }, { wch: 10 }, { wch: 16 }, { wch: 12 }]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'BangKe')
    XLSX.writeFile(wb, `bang-ke-${laMua ? 'mua-vao' : 'ban-ra'}-${maKy}.xlsx`)
  }

  return (
    <div>
      <div className="cmdbar">
        <h1>Bảng kê thuế</h1>
        <div className="sub">Bảng kê hóa đơn mua vào / bán ra theo kỳ, bung theo từng thuế suất · xuất Excel nộp kèm tờ khai</div>
      </div>

      <div className="card">
        <div className="grid4">
          <div><label className="lbl">Kỳ kê khai</label>
            <Sel value={maKy} onChange={setMaKy} placeholder="Chọn kỳ…"
              options={dsKy.map(k => ({ v: k.ma_ky, label: `${k.ma_ky}${k.trang_thai === 'da_khoa' ? ' · đã khóa' : ''}` }))} /></div>
          <div><label className="lbl">Nguồn</label>
            <Sel value={nguon} onChange={setNguon} options={[
              { v: 'mua', label: 'Mua vào (gồm MTT mua)' },
              { v: 'ban', label: 'Bán ra (gồm MTT bán)' },
            ]} /></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-ai" style={{ width: '100%' }} onClick={xem} disabled={loading}>
              {loading ? <Spin /> : 'Xem bảng kê'}</button></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-gold" style={{ width: '100%' }} onClick={xuatExcel} disabled={!rows.length}>
              Xuất Excel ({money(rows.length)} dòng)</button></div>
        </div>
        {tienDo && <div className="hint" style={{ marginTop: 8 }}>{tienDo}</div>}
        {daXem && rows.length === 0 && (
          <div className="hint" style={{ marginTop: 8 }}>
            Kỳ này chưa có hóa đơn nào. Nếu đã tải hóa đơn mà vẫn trống: vào <b>Kỳ kê khai</b> bấm <b>Gán kỳ cho hóa đơn</b> rồi xem lại.
          </div>
        )}
        {rows.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            <Chip kind="gray">Số hóa đơn: <b style={{ marginLeft: 4 }}>{money(tongHd)}</b></Chip>
            <Chip kind="gray">Số dòng (theo thuế suất): <b style={{ marginLeft: 4 }}>{money(rows.length)}</b></Chip>
            <Chip>Σ chưa thuế: <b style={{ marginLeft: 4 }}>{money(tong.cthue)}</b></Chip>
            <Chip kind="ok">Σ tiền thuế: <b style={{ marginLeft: 4 }}>{money(tong.thue)}</b></Chip>
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="tbl">
            <thead><tr>
              <th>STT</th><th>Số HĐ</th><th>Ký hiệu</th><th>Ngày lập</th>
              <th className="left">Tên {laMua ? 'người bán' : 'người mua'}</th><th>MST</th>
              <th>Chưa thuế</th><th>TS</th><th>Tiền thuế</th><th>Ghi chú</th>
            </tr></thead>
            <tbody>
              {rows.slice(0, 200).map((r, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td style={{ fontFamily: 'var(--mono)' }}>{r.shdon}</td>
                  <td style={{ fontFamily: 'var(--mono)' }}>{r.khhdon}</td>
                  <td>{dateVN(r.tdlap)}</td>
                  <td className="left" style={{ maxWidth: 340, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.ten}</td>
                  <td style={{ fontFamily: 'var(--mono)' }}>{r.mst}</td>
                  <td className="money">{money(r.cthue)}</td>
                  <td>{r.tsuat}</td>
                  <td className="money">{money(r.thue)}</td>
                  <td>{r.ve_muon ? <Chip kind="warn">về muộn</Chip> : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 200 && <div className="hint" style={{ padding: '10px 14px' }}>Đang xem 200 dòng đầu — file Excel xuất ra có đủ {money(rows.length)} dòng.</div>}
        </div>
      )}
    </div>
  )
}
